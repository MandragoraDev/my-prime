import type { Metadata } from "next";
import { WeighInCard } from "@/components/body/weigh-in-card";
import { TodayWorkoutCard } from "@/components/gym/today-workout-card";
import { MainQuests } from "@/components/habits/main-quests";
import { SideQuestBoard } from "@/components/quests/side-quest-board";
import { CharacterSummary } from "@/components/rpg/character-summary";
import { TodayHeader } from "@/components/today/today-header";

export const metadata: Metadata = { title: "Hoy" };

export default function TodayPage() {
  return (
    <>
      <TodayHeader />
      <div className="space-y-6">
        <CharacterSummary />
        <WeighInCard />
        <TodayWorkoutCard />
        <MainQuests />
        <SideQuestBoard />
      </div>
    </>
  );
}
