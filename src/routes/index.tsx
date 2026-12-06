import { createFileRoute } from "@tanstack/react-router";
import { BridalShowcase } from "@/components/site/BridalShowcase";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      {
        title: "The Art of Bridal Transformation | Nandhini Beauty Parlour & Makeovers",
      },
      {
        name: "description",
        content:
          "Experience the art of Indian bridal transformation at Nandhini Beauty Parlour & Makeovers, Kakinada — bridal makeup, hairstyling, floral gajra, saree draping & mehndi.",
      },
    ],
  }),
  component: BridalShowcase,
});
