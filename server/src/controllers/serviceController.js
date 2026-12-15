import * as serviceService from '../services/serviceService.js';

export async function listServices(req, res) {
  const services = await serviceService.listServices(req.validated.query);
  res.status(200).json({ success: true, data: services });
}

export async function getServiceById(req, res) {
  const service = await serviceService.getServiceById(req.validated.params.id);
  res.status(200).json({ success: true, data: service });
}

export async function createService(req, res) {
  const service = await serviceService.createService(req.validated.body);
  res.status(201).json({ success: true, data: service });
}

export async function updateService(req, res) {
  const service = await serviceService.updateService(
    req.validated.params.id,
    req.validated.body
  );
  res.status(200).json({ success: true, data: service });
}

export async function deleteService(req, res) {
  const result = await serviceService.deleteService(
    req.validated.params.id,
    req.validated.query
  );
  res.status(200).json({ success: true, data: result });
}
