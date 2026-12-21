import { useOutletContext } from "react-router-dom";

export default function DisplayHome() {
  const { sequence } = useOutletContext();

  // --------------------------------------------------
  // NO SEQUENCE → HOME PAGE
  // --------------------------------------------------

  if (!sequence) {
    return (
      <div className="flex h-[100dvh] w-full items-center justify-center overflow-hidden bg-white px-6">
        <h1
          className="
            text-center
            text-[clamp(2rem,5vw,4.5rem)]
            font-medium
            tracking-[-0.03em]
            text-gray-900
          "
        >
          Home Page
        </h1>
      </div>
    );
  }

  // --------------------------------------------------
  // SEQUENCE RECEIVED → SHOW EXACTLY THE SEQUENCE
  // --------------------------------------------------

  return (
    <div className="flex h-[100dvh] w-full items-center justify-center overflow-hidden bg-white px-6">
      <div
  className="
    text-center
    text-[clamp(8rem,30vw,24rem)]
    font-bold
    leading-none
    tracking-[0.02em]
    text-gray-900
  "
>
  {sequence}
</div>
    </div>
  );
}