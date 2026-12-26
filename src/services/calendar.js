import { google } from 'googleapis';
import fs from 'fs';

function obtenerClienteCalendar() {
  let creds = null;
  if (process.env.GOOGLE_CREDENTIALS_JSON) {
    creds = JSON.parse(process.env.GOOGLE_CREDENTIALS_JSON);
  } else {
    const credPath = process.env.GOOGLE_CREDENTIALS_PATH || './google-credentials.json';
    if (!fs.existsSync(credPath)) return null;
    creds = JSON.parse(fs.readFileSync(credPath, 'utf8'));
  }
  const auth = new google.auth.JWT({
    email: creds.client_email,
    key: creds.private_key,
    scopes: ["https://www.googleapis.com/auth/calendar"],
  });
  return google.calendar({ version: 'v3', auth });
}

export async function consultarDisponibilidad({ calendarId, fechaIso, horarioInicio = 8, horarioFin = 18, duracionMin = 30 }) {
  const calendar = obtenerClienteCalendar();
  if (!calendar || !calendarId) {
    return { ok: false, mensaje: 'Google Calendar no está configurado para este negocio.' };
  }

  const inicioDia = new Date(`${fechaIso}T00:00:00-05:00`);
  const finDia = new Date(`${fechaIso}T23:59:59-05:00`);

  const res = await calendar.events.list({
    calendarId,
    timeMin: inicioDia.toISOString(),
    timeMax: finDia.toISOString(),
    singleEvents: true,
    orderBy: 'startTime',
  });

  const ocupados = (res.data.items || []).map((ev) => ({
    inicio: new Date(ev.start.dateTime || ev.start.date).getTime(),
    fin: new Date(ev.end.dateTime || ev.end.date).getTime(),
  }));

  const libres = [];
  for (let hora = horarioInicio; hora < horarioFin; hora++) {
    for (let min = 0; min < 60; min += duracionMin) {
      const hStr = String(hora).padStart(2, '0');
      const mStr = String(min).padStart(2, '0');
      const slotInicio = new Date(`${fechaIso}T${hStr}:${mStr}:00-05:00`).getTime();
      const slotFin = slotInicio + duracionMin * 60 * 1000;

      const choca = ocupados.some((oc) => slotInicio < oc.fin && slotFin > oc.inicio);
      if (!choca) libres.push(`${hStr}:${mStr}`);
    }
  }

  return { ok: true, fecha: fechaIso, horarios_disponibles: libres };
}

export async function crearCitaCalendar({ calendarId, nombreCliente, telefono, motivo, fechaIso, horaInicio, duracionMin = 30 }) {
  const calendar = obtenerClienteCalendar();
  if (!calendar || !calendarId) {
    return { ok: false, mensaje: 'Google Calendar no está configurado.' };
  }

  try { await calendar.calendarList.insert({ requestBody: { id: calendarId } }); } catch {}
  const inicio = new Date(`${fechaIso}T${horaInicio}:00-05:00`);
  const fin = new Date(inicio.getTime() + duracionMin * 60 * 1000);

  const evento = await calendar.events.insert({
    calendarId,
    requestBody: {
      summary: `Cita: ${nombreCliente} - ${motivo}`,
      description: `Cliente: ${nombreCliente}\nWhatsApp: ${telefono}\nMotivo: ${motivo}\nAgendado por NexIA`,
      start: { dateTime: inicio.toISOString(), timeZone: 'America/Bogota' },
      end: { dateTime: fin.toISOString(), timeZone: 'America/Bogota' },
    },
  });

  return {
    ok: true,
    eventId: evento.data.id,
    inicioIso: inicio.toISOString(),
    finIso: fin.toISOString(),
  };
}
