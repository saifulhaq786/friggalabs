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
