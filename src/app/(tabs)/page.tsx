import type { Metadata } from "next";
import { WeighInCard } from "@/components/body/weigh-in-card";
import { TodayWorkoutCard } from "@/components/gym/today-workout-card";
import { MainQuests } from "@/components/habits/main-quests";
import { JournalCard } from "@/components/journal/journal-card";
import { SideQuestBoard } from "@/components/quests/side-quest-board";
import { CharacterSummary } from "@/components/rpg/character-summary";
import { DailyMaxim } from "@/components/today/daily-maxim";
import { TodayHeader } from "@/components/today/today-header";
import { WeeklyReviewCard } from "@/components/today/weekly-review-card";

export const metadata: Metadata = { title: "Hoy" };

export default function TodayPage() {
  return (
    <>
      <TodayHeader />
      <div className="space-y-6">
        <DailyMaxim />
        <CharacterSummary />
        <WeeklyReviewCard />
        <WeighInCard />
        <TodayWorkoutCard />
        <MainQuests />
        <JournalCard />
        <SideQuestBoard />
      </div>
    </>
  );
}
