import type { Metadata } from "next";
import { WorkoutScreen } from "@/components/workout/workout-screen";

export const metadata: Metadata = { title: "Entreno" };

export default function WorkoutPage() {
  return <WorkoutScreen />;
}
