import { Outlet, useNavigate } from "react-router-dom";
import { useWebRTC } from "./hooks/useWebRTC";
import { CONNECTION_STATE } from "./config/constants";
import ConnectionScreen from "./components/ConnectionScreen";

export default function App() {
    const navigate = useNavigate();
    const webrtc = useWebRTC();

    const handleManReachedEnd = () => {
        console.log("[App] Man visually reached end");
        navigate("/result");
    };

    if (
        webrtc.connectionState !==
        CONNECTION_STATE.CONNECTED
    ) {
        return (
            <ConnectionScreen
                device="DISPLAY"
                title="Searching for Scanner"
                description="Looking for a nearby Scanner device..."
            />
        );
    }

    return (
        <Outlet
            context={{
                manX: webrtc.manX,

                rotation: webrtc.rotation,
                resetRotation: webrtc.resetRotation,

                sequence: webrtc.sequence,
                resetSequence: webrtc.resetSequence,

                // Questionnaire / dynamic messages
                lastMessage: webrtc.lastMessage,

                onManReachedEnd: handleManReachedEnd,
                resetManX: webrtc.resetManX,
            }}
        />
    );
}