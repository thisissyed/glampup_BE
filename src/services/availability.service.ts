import { availabilityRepository } from "../repositories/availability.repository.js";
import { serviceRepository } from "../repositories/service.repository.js";
import { ValidationError, NotFoundError } from "../utils/errors.js";

export interface BookableTimeWindow {
  startsAt: string;
  endsAt: string;
}

export interface PublicAvailabilityResponse {
  timezone: string;
  slots: BookableTimeWindow[];
}

export class AvailabilityService {
  private readonly businessId = "00000000-0000-0000-0000-000000000001";
  private readonly timezone = "Asia/Kolkata";

  async getPublicAvailability(
    from: Date,
    to: Date,
    serviceId?: string
  ): Promise<PublicAvailabilityResponse> {
    if (isNaN(from.getTime()) || isNaN(to.getTime())) {
      throw new ValidationError("Invalid from or to timestamp format.");
    }

    if (to <= from) {
      throw new ValidationError("'to' parameter must be later than 'from' parameter.");
    }

    // Max query range: 60 days
    const maxRangeMs = 60 * 24 * 60 * 60 * 1000;
    if (to.getTime() - from.getTime() > maxRangeMs) {
      throw new ValidationError("Availability query range cannot exceed 60 days.");
    }

    let requiredDurationMinutes = 60;
    if (serviceId) {
      const service = await serviceRepository.findActiveServiceById(serviceId, this.businessId);
      if (!service) {
        throw new NotFoundError(`Active service with ID '${serviceId}' was not found.`);
      }
      requiredDurationMinutes =
        service.durationMinutes +
        service.prepBufferMinutes +
        service.cleanupBufferMinutes;
    }

    // 1. Fetch public availability slots
    const rawSlots = await availabilityRepository.findPublicSlotsInRange(
      this.businessId,
      from,
      to
    );

    // 2. Fetch active booking reservations
    const reservedRanges = await availabilityRepository.findActiveReservedRanges(
      this.businessId,
      from,
      to
    );

    // Available slots from calendar
    const availableIntervals = rawSlots
      .filter((s) => s.status === "available")
      .map((s) => ({ start: s.startsAt.getTime(), end: s.endsAt.getTime() }));

    // Blocked intervals (explicit unavailable slots + active reserved booking ranges)
    const blockedIntervals = [
      ...rawSlots
        .filter((s) => s.status === "unavailable")
        .map((s) => ({ start: s.startsAt.getTime(), end: s.endsAt.getTime() })),
      ...reservedRanges.map((r) => ({
        start: r.startsAt.getTime(),
        end: r.endsAt.getTime(),
      })),
    ].sort((a, b) => a.start - b.start);

    // Calculate free windows by subtracting blocked intervals from available intervals
    const freeWindows: { start: number; end: number }[] = [];
    const minRequiredMs = requiredDurationMinutes * 60 * 1000;

    for (const avail of availableIntervals) {
      let currentStart = avail.start;

      for (const blocked of blockedIntervals) {
        if (blocked.end <= currentStart) continue;
        if (blocked.start >= avail.end) break;

        if (blocked.start > currentStart) {
          const windowDuration = blocked.start - currentStart;
          if (windowDuration >= minRequiredMs) {
            freeWindows.push({ start: currentStart, end: blocked.start });
          }
        }
        currentStart = Math.max(currentStart, blocked.end);
        if (currentStart >= avail.end) break;
      }

      if (currentStart < avail.end) {
        const remainingDuration = avail.end - currentStart;
        if (remainingDuration >= minRequiredMs) {
          freeWindows.push({ start: currentStart, end: avail.end });
        }
      }
    }

    return {
      timezone: this.timezone,
      slots: freeWindows.map((w) => ({
        startsAt: new Date(w.start).toISOString(),
        endsAt: new Date(w.end).toISOString(),
      })),
    };
  }
}

export const availabilityService = new AvailabilityService();
