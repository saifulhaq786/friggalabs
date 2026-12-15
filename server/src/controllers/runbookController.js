import * as runbookService from '../services/runbookService.js';

export async function listRunbooks(req, res) {
  const { items, meta } = await runbookService.listRunbooks(req.validated.query);
  res.status(200).json({ success: true, data: items, meta });
}

export async function getRunbookById(req, res) {
  const runbook = await runbookService.getRunbookById(req.validated.params.id);
  res.status(200).json({ success: true, data: runbook });
}

export async function createRunbook(req, res) {
  const runbook = await runbookService.createRunbook(req.validated.body);
  res.status(201).json({ success: true, data: runbook });
}

export async function updateRunbook(req, res) {
  const runbook = await runbookService.updateRunbook(
    req.validated.params.id,
    req.validated.body
  );
  res.status(200).json({ success: true, data: runbook });
}

export async function deleteRunbook(req, res) {
  const result = await runbookService.deleteRunbook(req.validated.params.id);
  res.status(200).json({ success: true, data: result });
}
