import { TestDisplayBridge } from "./services/webrtc/TestDisplayBridge";

const bridge = new TestDisplayBridge();

window.acceptScannerOffer = async (offerJson) => {
  try {
    const offer = JSON.parse(offerJson);

    const answer = await bridge.acceptOffer(offer);

    console.log("================================");
    console.log("📋 DISPLAY ANSWER");
    console.log("================================");
    console.log(JSON.stringify(answer));

    return answer;
  } catch (error) {
    console.error("❌ Failed to accept Scanner offer:", error);
    throw error;
  }
};