import * as incidentService from '../services/incidentService.js';

export async function listIncidents(req, res) {
  const { items, meta } = await incidentService.listIncidents(req.validated.query);
  res.status(200).json({ success: true, data: items, meta });
}

export async function getIncidentById(req, res) {
  const incident = await incidentService.getIncidentById(req.validated.params.id);
  res.status(200).json({ success: true, data: incident });
}

export async function createIncident(req, res) {
  const incident = await incidentService.createIncident(req.validated.body);
  res.status(201).json({ success: true, data: incident });
}

export async function updateIncident(req, res) {
  const incident = await incidentService.updateIncident(
    req.validated.params.id,
    req.validated.body
  );
  res.status(200).json({ success: true, data: incident });
}

export async function transitionIncidentStatus(req, res) {
  const incident = await incidentService.transitionIncidentStatus(
    req.validated.params.id,
    req.validated.body
  );
  res.status(200).json({ success: true, data: incident });
}

export async function appendTimelineEntry(req, res) {
  const incident = await incidentService.appendTimelineEntry(
    req.validated.params.id,
    req.validated.body
  );
  res.status(201).json({ success: true, data: incident });
}

export async function deleteIncident(req, res) {
  const result = await incidentService.deleteIncident(req.validated.params.id);
  res.status(200).json({ success: true, data: result });
}

export async function exportIncidentPostmortem(req, res) {
  const incident = await incidentService.getIncidentById(req.validated.params.id);

  // Format timeline entries sorted by createdAt
  const sortedTimeline = [...incident.timeline].sort(
    (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
  );

  const formattedTimeline = sortedTimeline
    .map(entry => {
      const date = new Date(entry.createdAt);
      const formattedDate = `${date.getMonth() + 1}/${date.getDate()}/${date.getFullYear()} ${date.getHours()}:${date.getMinutes().toString().padStart(2, '0')}`;
      const typeDisplay = {
        note: 'Note',
        status_change: 'Status Change',
        runbook_applied: 'Runbook Applied',
      }[entry.type] || entry.type;

      return `* [${formattedDate}] ${typeDisplay}: ${entry.message}`;
    })
    .join('\n\n');

  // Build postmortem content
  let content = `# Incident ${incident.incidentKey}\n\n`;
  content += `**Title:** ${incident.title}\n`;
  content += `**Status:** ${incident.status}\n`;
  content += `**Severity:** ${incident.severity}\n`;
  content += `**Service:** ${incident.service?.name || 'N/A'}\n`;

  if (incident.runbookId) {
    content += `**Runbook:** ${incident.runbook?.title || 'N/A'}\n`;
  }

  content += `\n## Timeline\n\n${formattedTimeline}\n\n`;

  // Add root cause if present
  if (incident.rootCause && incident.rootCause.trim()) {
    content += `## Root Cause\n\n${incident.rootCause}\n\n`;
  }

  // Add action items if present
  if (incident.actionItems && incident.actionItems.length > 0) {
    content += `## Action Items\n\n`;
    incident.actionItems.forEach(item => {
      const status = item.done ? '✓' : '✗';
      content += `* ${status} ${item.text} (Owner: ${item.owner})\n`;
    });
  }

  // Add resolution time if available
  if (incident.resolvedAt && incident.startedAt) {
    const diffMs = incident.resolvedAt.getTime() - incident.startedAt.getTime();
    const durationMinutes = Math.round(diffMs / 60000);
    content += `## Resolution\n\nResolved in ${durationMinutes} minutes\n`;
  }

  // Set response headers
  res.setHeader('Content-Type', 'text/markdown');
  res.setHeader('Content-Disposition', `attachment; filename="${incident.incidentKey}-postmortem.md"`);

  // Send markdown content
  res.status(200).send(content);
}