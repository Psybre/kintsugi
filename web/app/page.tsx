import { Beyond, Closing, Hero, Honest, Idea, Layers, Proof } from "@/components/landing/sections";
import { ShardStory } from "@/components/landing/shard-story";

export default function LandingPage() {
  return (
    <main className="k-landing">
      <Hero />
      <Idea />
      <ShardStory />
      <Layers />
      <Proof />
      <Beyond />
      <Honest />
      <Closing />
    </main>
  );
}
