import { z } from "zod";

export const issueQuotationSchema = z
  .object({
    quotedTotal: z.union([z.string(), z.number()]).transform((val) => String(val)),
    travelFee: z
      .union([z.string(), z.number()])
      .optional()
      .default("0.00")
      .transform((val) => String(val)),
    advanceRequired: z.union([z.string(), z.number()]).transform((val) => String(val)),
    paymentDeadline: z.string().datetime({ offset: true }).or(z.string().datetime()),
    cancellationPolicySnapshot: z.string().min(5).optional(),
  })
  .refine(
    (data) => {
      const total = parseFloat(data.quotedTotal);
      return !isNaN(total) && total > 0;
    },
    { message: "quotedTotal must be a positive number.", path: ["quotedTotal"] }
  )
  .refine(
    (data) => {
      const travel = parseFloat(data.travelFee);
      return !isNaN(travel) && travel >= 0;
    },
    { message: "travelFee must be zero or a positive number.", path: ["travelFee"] }
  )
  .refine(
    (data) => {
      const total = parseFloat(data.quotedTotal);
      const advance = parseFloat(data.advanceRequired);
      return !isNaN(advance) && advance > 0 && advance <= total;
    },
    {
      message: "advanceRequired must be greater than zero and no greater than quotedTotal.",
      path: ["advanceRequired"],
    }
  );

export type IssueQuotationInput = z.infer<typeof issueQuotationSchema>;
