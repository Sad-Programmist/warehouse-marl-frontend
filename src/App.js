import React from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import ProtectedRoute from "./components/auth/ProtectedRoute";
import AppShell from "./components/layout/AppShell";

import AccountPage from "./pages/AccountPage";
import ComparisonPage from "./pages/ComparisonPage";
import ExperimentDetailsPage from "./pages/ExperimentDetailsPage";
import ExperimentsPage from "./pages/ExperimentsPage";
import LoginPage from "./pages/LoginPage";
import MapDetailsPage from "./pages/MapDetailsPage";
import MapsPage from "./pages/MapsPage";
import RegisterPage from "./pages/RegisterPage";
import RunCreatePage from "./pages/RunCreatePage";
import RunDetailsPage from "./pages/RunDetailsPage";
import RunsPage from "./pages/RunsPage";
import SimulationPage from "./pages/SimulationPage";

export default function App() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<Navigate to="/maps" replace />} />

        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        <Route
          path="/account"
          element={
            <ProtectedRoute>
              <AccountPage />
            </ProtectedRoute>
          }
        />

        <Route path="/maps" element={<MapsPage />} />
        <Route
          path="/maps/new"
          element={
            <ProtectedRoute>
              <MapDetailsPage />
            </ProtectedRoute>
          }
        />
        <Route path="/maps/:mapId" element={<MapDetailsPage />} />

        <Route path="/experiments" element={<ExperimentsPage />} />
        <Route
          path="/experiments/new"
          element={
            <ProtectedRoute>
              <ExperimentDetailsPage />
            </ProtectedRoute>
          }
        />
        <Route path="/experiments/:experimentId" element={<ExperimentDetailsPage />} />

        <Route path="/runs" element={<RunsPage />} />
        <Route
          path="/runs/new"
          element={
            <ProtectedRoute>
              <RunCreatePage />
            </ProtectedRoute>
          }
        />
        <Route path="/runs/:runId" element={<RunDetailsPage />} />

        <Route path="/comparison" element={<ComparisonPage />} />
        <Route path="/simulation" element={<SimulationPage />} />

        <Route path="*" element={<Navigate to="/maps" replace />} />
      </Routes>
    </AppShell>
  );
}