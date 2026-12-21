import { MemoryRouter, Routes, Route } from "react-router-dom";

import RemoveApp from "./remove/src/App";
import DisplayHome from "./remove/src/components/DisplayHome";
import ResultPage from "./remove/src/components/resultpage";

import "./remove/src/App.css";

export default function RemoveDisplay() {
    return (
        <div className="fixed inset-0 h-[100dvh] w-[100vw] overflow-hidden bg-white">
            <MemoryRouter>
                <Routes>
                    <Route path="/" element={<RemoveApp />}>
                        <Route index element={<DisplayHome />} />
                        <Route path="result" element={<ResultPage />} />
                    </Route>
                </Routes>
            </MemoryRouter>
        </div>
    );
}