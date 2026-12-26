import Anthropic from '@anthropic-ai/sdk';
import { supabase } from './supabase.js';
import { consultarDisponibilidad, crearCitaCalendar } from './calendar.js';

const MODELO_CLAUDE = 'claude-haiku-4-5-20251001';

const TOOLS_CALENDAR = [
  {
    name: 'consultar_disponibilidad',
    description: 'Consulta los horarios libres en Google Calendar para una fecha específica (formato YYYY-MM-DD).',
    input_schema: {
      type: 'object',
      properties: {
        fecha_iso: { type: 'string', description: 'Fecha en formato YYYY-MM-DD' },
      },
      required: ['fecha_iso'],
    },
  },
  {
    name: 'agendar_cita',
    description: 'Agenda una cita confirmada en Google Calendar y la registra en el sistema.',
    input_schema: {
      type: 'object',
      properties: {
        nombre_cliente: { type: 'string', description: 'Nombre completo del cliente' },
        motivo: { type: 'string', description: 'Servicio o motivo de la cita' },
        fecha_iso: { type: 'string', description: 'Fecha en formato YYYY-MM-DD' },
        hora_inicio: { type: 'string', description: 'Hora en formato HH:MM de 24 horas (ej. 14:30)' },
      },
      required: ['nombre_cliente', 'motivo', 'fecha_iso', 'hora_inicio'],
    },
  },
];

async function guardarMensaje(clienteSlug, telefonoUsuario, rol, contenido) {
  await supabase.from('mensajes_bot').insert({
    cliente_slug: clienteSlug,
    telefono_usuario: telefonoUsuario,
    rol,
    contenido,
  });
}

async function obtenerHistorial(clienteSlug, telefonoUsuario) {
  const { data } = await supabase
    .from('mensajes_bot')
    .select('rol, contenido')
    .eq('cliente_slug', clienteSlug)
    .eq('telefono_usuario', telefonoUsuario)
    .order('created_at', { ascending: false })
    .limit(10);

  return (data || []).reverse().map((m) => ({
    role: m.rol,
    content: m.contenido,
  }));
}

export async function procesarMensajeCliente({ negocio, telefonoUsuario, mensajeTexto }) {
  await guardarMensaje(negocio.slug, telefonoUsuario, 'user', mensajeTexto);

  const apiKey = process.env.ANTHROPIC_API_KEY || '';
  const sinApiKey = !apiKey || apiKey.startsWith('PEGA_AQUI');

  if (sinApiKey) {
    const estadoCal = negocio.calendar_enabled
      ? `✅ Agenda activa (${negocio.google_calendar_id || 'sin correo asignado'})`
      : '⏸️ Agenda desactivada desde Panel Maestro';
    if (mensajeTexto.toLowerCase().includes("agendar") && negocio.calendar_enabled && negocio.google_calendar_id) {
      const manana = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
      const cita = await crearCitaCalendar({
        calendarId: negocio.google_calendar_id,
        nombreCliente: "Cliente Demo",
        telefono: telefonoUsuario,
        motivo: "Cita de prueba desde Simulador",
        fechaIso: manana,
        horaInicio: "10:00",
        duracionMin: negocio.duracion_cita_min ?? 30
      });
      if (cita.ok) {
        await supabase.from("citas_bot").insert({
          cliente_slug: negocio.slug,
          telefono_usuario: telefonoUsuario,
          nombre_cliente: "Cliente Demo",
          fecha_inicio: cita.inicioIso,
          fecha_fin: cita.finIso,
          motivo: "Cita de prueba desde Simulador",
          google_event_id: cita.eventId
        });
        const okMsg = "✅ [Prueba Calendar Real] ¡Cita agendada para mañana (" + manana + ") a las 10:00 AM en " + negocio.google_calendar_id + "!";
        await guardarMensaje(negocio.slug, telefonoUsuario, "assistant", okMsg);
        return okMsg;
      }
    }
    const respuestaDemo = `[Muestra Gratis - Sin gastar saldo Claude]\nHola, soy el asistente de *${negocio.nombre_negocio}*.\nRecibí tu mensaje: "${mensajeTexto}".\nEstado de agenda: ${estadoCal}.\n(Cuando agregues tu ANTHROPIC_API_KEY en .env, responderé con IA real y agendaré en Google Calendar).`;
    await guardarMensaje(negocio.slug, telefonoUsuario, 'assistant', respuestaDemo);
    return respuestaDemo;
  }

  const anthropic = new Anthropic({ apiKey });
  const historial = await obtenerHistorial(negocio.slug, telefonoUsuario);
  const hoyColombia = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());

  const systemPrompt = `${negocio.system_prompt}\n\nFecha actual en Colombia: ${hoyColombia}.\n${negocio.catalogo_url ? `Enlace de catálogo PDF: ${negocio.catalogo_url}` : ''}\n${negocio.calendar_enabled ? 'Tienes acceso a Google Calendar para consultar horarios y agendar citas.' : 'El agendamiento automático está desactivado por el administrador.'}`;

  const tools = negocio.calendar_enabled ? TOOLS_CALENDAR : [];
  let messages = [...historial];

  let response = await anthropic.messages.create({
    model: MODELO_CLAUDE,
    max_tokens: 600,
    system: systemPrompt,
    messages,
    ...(tools.length > 0 ? { tools } : {}),
  });

  while (response.stop_reason === 'tool_use') {
    const toolUse = response.content.find((block) => block.type === 'tool_use');
    if (!toolUse) break;

    let resultadoTool = { ok: false, mensaje: 'Herramienta no reconocida' };

    if (toolUse.name === 'consultar_disponibilidad') {
      resultadoTool = await consultarDisponibilidad({
        calendarId: negocio.google_calendar_id,
        fechaIso: toolUse.input.fecha_iso,
        horarioInicio: negocio.horario_inicio ?? 8,
        horarioFin: negocio.horario_fin ?? 18,
        duracionMin: negocio.duracion_cita_min ?? 30,
      });
    } else if (toolUse.name === 'agendar_cita') {
      resultadoTool = await crearCitaCalendar({
        calendarId: negocio.google_calendar_id,
        nombreCliente: toolUse.input.nombre_cliente,
        telefono: telefonoUsuario,
        motivo: toolUse.input.motivo,
        fechaIso: toolUse.input.fecha_iso,
        horaInicio: toolUse.input.hora_inicio,
        duracionMin: negocio.duracion_cita_min ?? 30,
      });

      if (resultadoTool.ok) {
        await supabase.from('citas_bot').insert({
          cliente_slug: negocio.slug,
          telefono_usuario: telefonoUsuario,
          nombre_cliente: toolUse.input.nombre_cliente,
          fecha_inicio: resultadoTool.inicioIso,
          fecha_fin: resultadoTool.finIso,
          motivo: toolUse.input.motivo,
          google_event_id: resultadoTool.eventId,
        });
      }
    }

    messages.push({ role: 'assistant', content: response.content });
    messages.push({
      role: 'user',
      content: [{ type: 'tool_result', tool_use_id: toolUse.id, content: JSON.stringify(resultadoTool) }],
    });

    response = await anthropic.messages.create({
      model: MODELO_CLAUDE,
      max_tokens: 600,
      system: systemPrompt,
      messages,
      tools,
    });
  }

  const textoFinal = response.content.find((b) => b.type === 'text')?.text || '¿En qué más puedo ayudarte?';
  await guardarMensaje(negocio.slug, telefonoUsuario, 'assistant', textoFinal);
  return textoFinal;
}
