import { businessRepository, PublicBusinessProfile } from "../repositories/business.repository.js";
import { serviceRepository } from "../repositories/service.repository.js";
import { contentRepository } from "../repositories/content.repository.js";
import { NotFoundError } from "../utils/errors.js";
import { ServiceEntity, ContentItemEntity } from "../types/index.js";

export class CatalogueService {
  async getPublicProfile(): Promise<PublicBusinessProfile> {
    return businessRepository.getPublicProfile();
  }

  async getActiveServices(): Promise<ServiceEntity[]> {
    return serviceRepository.findActiveServices();
  }

  async getActiveService(serviceId: string): Promise<ServiceEntity> {
    const service = await serviceRepository.findActiveServiceById(serviceId);
    if (!service) {
      throw new NotFoundError(`Active service with ID '${serviceId}' not found.`);
    }
    return service;
  }

  async getPublishedPortfolio(): Promise<ContentItemEntity[]> {
    return contentRepository.findPublishedConsentedContent();
  }
}

export const catalogueService = new CatalogueService();
