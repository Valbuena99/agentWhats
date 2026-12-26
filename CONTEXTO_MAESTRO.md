# Contexto Maestro: AgenteWhats · NexIA

> **Instrucción para la IA:** Este documento contiene la arquitectura completa, URLs en producción, credenciales configuradas y pasos finales de activación del proyecto **AgenteWhats** (división de agentes IA en WhatsApp de **NexIA**).

---

## 1. Propósito y Estado Actual
* **Empresa Matriz:** **NexIA** — Estudio de Inteligencia Artificial y automatización empresarial (Florencia, Caquetá, Colombia).
* **Proyecto:** **AgenteWhats** — Plataforma multi-cliente (*multi-tenant*) para gestionar agentes de IA en WhatsApp Cloud API impulsados por **Claude Haiku (Anthropic)**, con memoria conversacional en **Supabase**, agendamiento real en **Google Calendar** y **Panel Maestro Web**.
* **Estado:** **100% desplegado y operativo en modo prueba** (sin consumo de saldo de Claude mientras `ANTHROPIC_API_KEY` sea placeholder).

---

## 2. URLs, Repositorio e Infraestructura en Producción
* **Ruta Local:** `C:\Proyectos\agenteWhats`
* **Repositorio GitHub:** `https://github.com` (Privado, rama `main`).
* **Servidor en Vivo (Render):** `https://onrender.com` (Plan Free, auto-deploy desde `main`).
* **Webhook listo para Meta WhatsApp Cloud API:**
  * **Callback URL:** `https://onrender.com`
  * **Verify Token:** `nexia_verify_2026`
* **Panel Maestro Web:** `https://onrender.com` (PIN Maestro: `Matalis12`).

---

## 3. Arquitectura Técnica y Credenciales
* **Backend & Panel:** Node.js (ES Modules) + Express + HTML/JS nativo (`src/server.js`, `src/routes/api.js`, `src/panel/index.html`).
* **Cerebro IA (`src/services/claudeAgent.js`):**
  * SDK oficial `@anthropic-ai/sdk` configurado con el modelo `claude-haiku-4-5-20251001` y *Tool Calling* (`consultar_disponibilidad` y `agendar_cita`).
  * Incluye **Modo Simulación Gratuita**: si `ANTHROPIC_API_KEY` está vacía o en `PEGA_AQUI`, responde sin gastar créditos y permite probar el agendamiento real escribiendo `agendar cita` en el simulador.
* **Google Calendar (`src/services/calendar.js`):**
  * Autenticación JWT con Cuenta de Servicio `nexia-calendar@https://gserviceaccount.com` (Proyecto Google Cloud `agentwhats-518920` con *Google Calendar API* habilitada).
  * Lee credenciales desde `GOOGLE_CREDENTIALS_JSON` en Render (y desde `google-credentials.json` en local).
  * Calendario de prueba operativo: `10be2a9b87d29efc68ac14612f6d371716c8d6ddbe8003f32b12822f7eda5dac@https://google.com` (*Citas NexIA*, con permiso de escritura activo).
* **Base de Datos (Supabase proyecto `https://supabase.co`):**
  * RLS activo y permisos `GRANT ALL` otorgados a `service_role`.
  * **`clientes_bot`:** Configuración por negocio (`nombre_negocio`, `slug`, `wa_phone_id`, `wa_token`, `system_prompt`, `catalogo_url`, `calendar_enabled`, `google_calendar_id`, `duracion_cita_min`, `horario_inicio`, `horario_fin`, `activo`). Negocio prueba: `clinica-sonrisa`.
  * **`mensajes_bot`:** Historial conversacional por usuario (últimos 10 turnos).
  * **`citas_bot`:** Registro de citas confirmadas con `google_event_id`.

---

## 4. Variables de Entorno Configuradas en Render
* `ADMIN_PIN=Matalis12`
* `SUPABASE_URL=https://supabase.co`
* `SUPABASE_SERVICE_KEY=...` *(clave `service_role`)*
* `WHATSAPP_VERIFY_TOKEN=nexia_verify_2026`
* `GOOGLE_CREDENTIALS_JSON=...` *(JSON en una sola línea de la cuenta de servicio)*
* `ANTHROPIC_API_KEY=PEGA_AQUI` *(pendiente de recarga)*

---

## 5. Checklist de Activación Final (Al cerrar el primer cliente)
1. **Anthropic Console (`https://claude.com`):** Recargar saldo mínimo ($5 USD), generar API Key y actualizar `ANTHROPIC_API_KEY` en Render.
2. **Meta Developers (`https://facebook.com`):** Configurar el Webhook apuntando a `https://onrender.com` con token `nexia_verify_2026`, suscribir el campo `messages`, y registrar el `Phone Number ID` y `Token Permanente` del cliente en el Panel Maestro.
3. **Google Calendar del Cliente:** Crear un calendario secundario (*Citas NexIA*) en la cuenta Google del cliente, compartirlo con `nexia-calendar@https://gserviceaccount.com` (permiso *"Realizar cambios y ver los detalles de todos los eventos"*) y pegar su ID en el Panel Maestro.
4. **Seguridad (Recomendado):** Rotar la clave JSON de `nexia-calendar@https://gserviceaccount.com` en Google Cloud Console y actualizar `GOOGLE_CREDENTIALS_JSON` en Render.
