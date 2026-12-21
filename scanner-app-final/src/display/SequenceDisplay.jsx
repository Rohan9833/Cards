import { MemoryRouter, Routes, Route } from "react-router-dom";

import SequenceApp from "./sequence/src/App";
import DisplayHome from "./sequence/src/components/DisplayHome";
import ResultPage from "./sequence/src/components/resultpage";

import "./sequence/src/App.css";

export default function SequenceDisplay() {
    return (
        <div className="fixed inset-0 h-[100dvh] w-[100vw] overflow-hidden bg-white">
            <MemoryRouter>
                <Routes>
                    <Route path="/" element={<SequenceApp />}>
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