import { MemoryRouter, Routes, Route } from "react-router-dom";

import AnimationApp from "./animation/src/App";
import DisplayHome from "./animation/src/components/DisplayHome";
import ResultPage from "./animation/src/components/resultpage";

import "./animation/src/App.css";

export default function AnimationDisplay() {
    return (
        <div className="fixed inset-0 h-[100dvh] w-[100vw] overflow-hidden bg-white">
            <MemoryRouter>
                <Routes>
                    <Route path="/" element={<AnimationApp />}>
                        <Route index element={<DisplayHome />} />
                        <Route path="result" element={<ResultPage />} />
                    </Route>
                </Routes>
            </MemoryRouter>
        </div>
    );
}