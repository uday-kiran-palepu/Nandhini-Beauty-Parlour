import { createFileRoute } from "@tanstack/react-router";
import { BridalShowcase } from "@/components/site/BridalShowcase";

export const Route = createFileRoute("/")({
  ssr: false,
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
  pendingComponent: () => <div className="fixed inset-0 bg-[#181014]" />,
  component: BridalShowcase,
});
