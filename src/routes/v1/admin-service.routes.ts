import { Router } from "express";
import { serviceRepository } from "../../repositories/service.repository.js";
import { requireAdmin } from "../../middleware/auth.middleware.js";
import { ValidationError, NotFoundError } from "../../utils/errors.js";
import { logger } from "../../utils/logger.js";

const router = Router();

// Require admin authentication for all service management routes
router.use(requireAdmin);

// 1. List all services (both active and inactive)
router.get("/", async (_req, res, next) => {
  try {
    const services = await serviceRepository.findAllServices();
    logger.debug({ count: services.length }, `[ADMIN SERVICE] Listed ${services.length} services`);

    res.json({
      data: services,
      meta: {
        count: services.length,
      },
    });
  } catch (err) {
    next(err);
  }
});

// 2. Create new service
router.post("/", async (req, res, next) => {
  try {
    const { name, description, durationMinutes, basePrice, prepBufferMinutes, cleanupBufferMinutes, displayOrder, isActive } = req.body || {};

    if (!name || typeof name !== "string" || name.trim().length < 2) {
      throw new ValidationError("Service name must be at least 2 characters.");
    }

    const duration = Number(durationMinutes);
    if (isNaN(duration) || duration < 15) {
      throw new ValidationError("Duration must be at least 15 minutes.");
    }

    const price = Number(basePrice);
    if (isNaN(price) || price < 0) {
      throw new ValidationError("Base price must be a valid non-negative number.");
    }

    const created = await serviceRepository.createService({
      name: name.trim(),
      description: description ? String(description).trim() : "",
      durationMinutes: duration,
      basePrice: price,
      prepBufferMinutes: prepBufferMinutes !== undefined ? Number(prepBufferMinutes) : 15,
      cleanupBufferMinutes: cleanupBufferMinutes !== undefined ? Number(cleanupBufferMinutes) : 15,
      displayOrder: displayOrder !== undefined ? Number(displayOrder) : 0,
      isActive: isActive !== undefined ? Boolean(isActive) : true,
    });

    logger.info(
      { serviceId: created.id, name: created.name, price: created.basePrice },
      `[ADMIN SERVICE] Created service: "${created.name}" (${created.id})`
    );

    res.status(201).json({
      data: created,
      meta: {},
    });
  } catch (err) {
    next(err);
  }
});

// 3. Get single service
router.get("/:serviceId", async (req, res, next) => {
  try {
    const { serviceId } = req.params;
    const service = await serviceRepository.findById(serviceId);
    if (!service) {
      throw new NotFoundError(`Service with ID '${serviceId}' not found.`);
    }

    res.json({
      data: service,
      meta: {},
    });
  } catch (err) {
    next(err);
  }
});

// 4. Update service
router.put("/:serviceId", async (req, res, next) => {
  try {
    const { serviceId } = req.params;
    const { name, description, durationMinutes, basePrice, prepBufferMinutes, cleanupBufferMinutes, displayOrder, isActive } = req.body || {};

    const updated = await serviceRepository.updateService(serviceId, {
      name: name !== undefined ? String(name).trim() : undefined,
      description: description !== undefined ? String(description).trim() : undefined,
      durationMinutes: durationMinutes !== undefined ? Number(durationMinutes) : undefined,
      basePrice: basePrice !== undefined ? Number(basePrice) : undefined,
      prepBufferMinutes: prepBufferMinutes !== undefined ? Number(prepBufferMinutes) : undefined,
      cleanupBufferMinutes: cleanupBufferMinutes !== undefined ? Number(cleanupBufferMinutes) : undefined,
      displayOrder: displayOrder !== undefined ? Number(displayOrder) : undefined,
      isActive: isActive !== undefined ? Boolean(isActive) : undefined,
    });

    if (!updated) {
      throw new NotFoundError(`Service with ID '${serviceId}' not found.`);
    }

    logger.info({ serviceId, name: updated.name }, `[ADMIN SERVICE] Updated service: "${updated.name}" (${serviceId})`);

    res.json({
      data: updated,
      meta: {},
    });
  } catch (err) {
    next(err);
  }
});

// 5. Toggle active status
router.post("/:serviceId/toggle-active", async (req, res, next) => {
  try {
    const { serviceId } = req.params;
    const { isActive } = req.body || {};

    const updated = await serviceRepository.toggleActive(serviceId, isActive !== undefined ? Boolean(isActive) : undefined);
    if (!updated) {
      throw new NotFoundError(`Service with ID '${serviceId}' not found.`);
    }

    logger.info(
      { serviceId, isActive: updated.isActive },
      `[ADMIN SERVICE] Toggled service active state to ${updated.isActive}: ${serviceId}`
    );

    res.json({
      data: {
        success: true,
        id: updated.id,
        isActive: updated.isActive,
      },
      meta: {},
    });
  } catch (err) {
    next(err);
  }
});

// 6. Delete or deactivate service
router.delete("/:serviceId", async (req, res, next) => {
  try {
    const { serviceId } = req.params;
    const success = await serviceRepository.deleteService(serviceId);
    if (!success) {
      throw new NotFoundError(`Service with ID '${serviceId}' not found.`);
    }

    logger.info({ serviceId }, `[ADMIN SERVICE] Deleted service: ${serviceId}`);

    res.json({
      data: {
        success: true,
        message: "Service removed successfully.",
      },
      meta: {},
    });
  } catch (err) {
    next(err);
  }
});

export default router;
