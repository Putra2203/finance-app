import { notFound } from "next/navigation";
import { ExperienceHarnessClient } from "./harness-client";

export const metadata = { title: "Experience Harness (Dev Only)" };

export default function ExperienceHarnessPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }
  return <ExperienceHarnessClient />;
}
