import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import "./index.css";
import "./App.css";
import App from "./App.jsx";
import DisplayHome from "./components/DisplayHome.jsx";
import ResultPage from "./components/resultpage.jsx";
/* =========================================================
   MINIMUM ROUTER SETUP
   ---------------------------------------------------------
   Added only because DisplayHome.jsx already calls
   useOutletContext() and expects a parent route with an
   <Outlet>. No other routing exists or is needed - a single
   layout route (App) with one index child (DisplayHome).
========================================================= */

const router = createBrowserRouter([
    {
        path: "/",
        element: <App />,
        children: [
            {
                index: true,
                element: <DisplayHome />,
            },
            {
                path: "result",
                element: <ResultPage />,
            },
        ],
    },
]);

createRoot(document.getElementById("root")).render(
    <StrictMode>
        <RouterProvider router={router} />
    </StrictMode>
);