import { SignalScore } from "@/lib/types";

export default function SignalBadge({ score }: { score: SignalScore }) {
  return (
    <span
      className="inline-flex items-center gap-[3px]"
      title={`Signal ${score}/3`}
    >
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={`w-[5px] h-[5px] rounded-full ${
            i < score
              ? score === 3
                ? "bg-sig-strong"
                : "bg-sig-mid"
              : "bg-sig-weak"
          }`}
        />
      ))}
    </span>
  );
}
