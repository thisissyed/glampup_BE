import { z } from "zod";

export const createBookingSchema = z.object({
  serviceId: z.string().uuid("Invalid service ID format."),
  eventStartsAt: z.string().datetime({ offset: true }).or(z.string().datetime()),
  customer: z.object({
    fullName: z.string().min(2, "Full name must be at least 2 characters."),
    phone: z.string().min(7, "Phone number is required."),
    email: z.string().email("Invalid email format.").optional().or(z.literal("")),
  }),
  eventAddress: z.union([
    z.string().min(5, "Event address must be at least 5 characters."),
    z.object({
      line1: z.string().min(1, "Address line 1 is required."),
      line2: z.string().optional(),
      city: z.string().min(1, "City is required."),
      state: z.string().optional(),
      postalCode: z.string().optional(),
      landmark: z.string().optional(),
    }).transform((addr) => {
      return [
        addr.line1,
        addr.line2,
        addr.landmark ? `Landmark: ${addr.landmark}` : null,
        addr.city,
        addr.state,
        addr.postalCode,
      ]
        .filter(Boolean)
        .join(", ");
    }),
  ]),
  peopleCount: z.coerce.number().int().min(1).max(20).default(1),
  customerNotes: z.string().max(1000).optional().default(""),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
