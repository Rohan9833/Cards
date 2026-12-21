import { MemoryRouter, Routes, Route } from "react-router-dom";

import RotateApp from "./rotate/src/App";
import DisplayHome from "./rotate/src/components/DisplayHome";
import ResultPage from "./rotate/src/components/resultpage";

import "./rotate/src/App.css";

export default function RotateDisplay() {
    return (
        <div className="fixed inset-0 h-[100dvh] w-[100vw] overflow-hidden bg-white">
            <MemoryRouter>
                <Routes>
                    <Route path="/" element={<RotateApp />}>
                        <Route
                            index
                            element={<DisplayHome />}
                        />

                        <Route
                            path="result"
                            element={<ResultPage />}
                        />
                    </Route>
                </Routes>
            </MemoryRouter>
        </div>
    );
}