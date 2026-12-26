import express from 'express';
import { supabase } from '../services/supabase.js';
import { procesarMensajeCliente } from '../services/claudeAgent.js';

export const apiRouter = express.Router();

// 1. Verificación del Webhook de Meta WhatsApp Cloud API
apiRouter.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

// 2. Recepción de mensajes reales desde WhatsApp Cloud API
apiRouter.post('/webhook', async (req, res) => {
  res.sendStatus(200);
  try {
    const value = req.body?.entry?.[0]?.changes?.[0]?.value;
    const message = value?.messages?.[0];
    if (!message || message.type !== 'text') return;

    const waPhoneId = value.metadata?.phone_number_id;
    const telefonoUsuario = message.from;
    const texto = message.text?.body;

    const { data: negocio } = await supabase
      .from('clientes_bot')
      .select('*')
      .eq('wa_phone_id', waPhoneId)
      .eq('activo', true)
      .maybeSingle();

    if (!negocio) return;

    const respuesta = await procesarMensajeCliente({ negocio, telefonoUsuario, mensajeTexto: texto });

    await fetch(`https://facebook.com{waPhoneId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${negocio.wa_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: telefonoUsuario,
        text: { body: respuesta },
      }),
    });
  } catch (err) {
    console.error('Error en webhook WhatsApp:', err.message);
  }
});

// 3. Endpoint para el Simulador de Chat en el Panel Maestro (Gratis)
apiRouter.post('/simular', async (req, res) => {
  try {
    const { slug, telefono, mensaje } = req.body;
    const { data: negocio, error } = await supabase
      .from('clientes_bot')
      .select('*')
      .eq('slug', slug)
      .maybeSingle();

    if (error || !negocio) return res.status(404).json({ error: 'Negocio no encontrado' });

    const respuesta = await procesarMensajeCliente({
      negocio,
      telefonoUsuario: telefono || '573000000000',
      mensajeTexto: mensaje,
    });

    res.json({ ok: true, respuesta });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

function verificarAdmin(req, res, next) {
  const pin = req.headers['x-admin-pin'];
  const expectedPin = (process.env.ADMIN_PIN || 'Matalis12').trim();
  if (!pin || pin.trim() !== expectedPin) {
    return res.status(401).json({ error: 'PIN maestro incorrecto' });
  }
  next();
}

apiRouter.get('/admin/negocios', verificarAdmin, async (req, res) => {
  const { data, error } = await supabase.from('clientes_bot').select('*').order('created_at', { ascending: false });
  if (error) return res.status(500).json({ error: error.message });
  res.json({ negocios: data });
});

apiRouter.post('/admin/negocios', verificarAdmin, async (req, res) => {
  const payload = req.body;
  const { data, error } = await supabase
    .from('clientes_bot')
    .upsert(payload, { onConflict: 'slug' })
    .select()
    .single();
  if (error) return res.status(500).json({ error: error.message });
  res.json({ ok: true, negocio: data });
});

apiRouter.patch('/admin/negocios/:slug/toggle', verificarAdmin, async (req, res) => {
  const { campo, valor } = req.body;
  if (!['activo', 'calendar_enabled'].includes(campo)) {
    return res.status(400).json({ error: 'Campo no permitido' });
  }
  const { error } = await supabase
    .from('clientes_bot')
    .update({ [campo]: Boolean(valor) })
    .eq('slug', req.params.slug);
  if (error) return res.status(500).json({ error: error.message });
  res.json({ ok: true });
});

apiRouter.get('/admin/citas', verificarAdmin, async (req, res) => {
  const { data, error } = await supabase
    .from('citas_bot')
    .select('*')
    .order('fecha_inicio', { ascending: false })
    .limit(50);
  if (error) return res.status(500).json({ error: error.message });
  res.json({ citas: data });
});
