import CardSequenceScanner from "../components/CardSequenceScanner";

export default function Scan({ webrtc }) {
  return (
    <div className="relative">
      <CardSequenceScanner
        webrtc={webrtc}
      />
    </div>
  );
}