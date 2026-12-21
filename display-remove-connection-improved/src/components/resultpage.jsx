import {
    useNavigate,
    useOutletContext,
} from "react-router-dom";

export default function ResultPage() {
   const navigate = useNavigate();

    const { resetManX } = useOutletContext();

    const handleHome = () => {
        resetManX();
        navigate("/");
    };

    return (
        <div
            style={{
                width: "100%",
                height: "100dvh",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
                backgroundColor: "#ffffff",
            }}
        >
            <div
                style={{
                    position: "relative",
                    width: "100%",
                    height: "100%",
                    maxWidth: "1080px",
                    aspectRatio: "4 / 3",
                    overflow: "hidden",
                }}
            >
                <img
                    src="/Sequence 1 page 1.png"
                    alt="Sequence 1 Page 1"
                    draggable={false}
                    style={{
                        width: "100%",
                        height: "100%",
                        display: "block",
                        objectFit: "fill",
                        userSelect: "none",
                    }}
                />

                {/* HOME BUTTON */}
                <button
                    onClick={handleHome}
                    style={{
                        position: "absolute",
                        bottom: "30px",
                        left: "50%",
                        transform: "translateX(-50%)",

                        padding: "14px 40px",
                        border: "none",
                        borderRadius: "10px",

                        backgroundColor: "#173A70",
                        color: "#ffffff",

                        fontSize: "20px",
                        fontWeight: "600",

                        cursor: "pointer",
                    }}
                >
                    Home
                </button>
            </div>
        </div>
    );
}