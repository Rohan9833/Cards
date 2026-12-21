import { MemoryRouter, Routes, Route } from "react-router-dom";

import EqualizerApp from "./src/App";
import DisplayHome from "./src/components/DisplayHome";
import ResultPage from "./src/components/resultpage";

import "./src/App.css";

export default function EqualizerDisplay() {
    return (
        <MemoryRouter>
            <Routes>
                <Route
                    path="/"
                    element={<EqualizerApp />}
                >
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
    );
}