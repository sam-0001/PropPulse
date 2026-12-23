/* Route configuration includes its local loading and error boundaries. */
/* eslint-disable react-refresh/only-export-components */
import { lazy, Suspense } from "react";
import {
  createBrowserRouter,
  Navigate,
  Outlet,
  useRouteError,
} from "react-router-dom";
import { ProtectedRoute } from "@/features/auth/session";
import { PageLoading, ErrorState } from "@/components/feedback/states";
const Login = lazy(() => import("@/features/auth/login"));
const Shell = lazy(() => import("@/components/layout/shell"));
const Dashboard = lazy(() => import("@/features/dashboard/dashboard"));
const Catalog = lazy(() => import("@/features/properties/catalog"));
const PropertyDetail = lazy(() => import("@/features/properties/detail"));
const PropertyForm = lazy(() => import("@/features/properties/form"));
const Reviews = lazy(() => import("@/features/reviews/reviews"));
const Users = lazy(() => import("@/features/users/users"));
const UserDetail = lazy(() =>
  import("@/features/users/users").then((module) => ({
    default: module.UserDetail,
  })),
);
const Appointments = lazy(() => import("@/features/appointments/appointments"));
const AppointmentDetail = lazy(() =>
  import("@/features/appointments/appointments").then((module) => ({
    default: module.AppointmentDetail,
  })),
);
const Leads = lazy(() => import("@/features/leads/leads"));
const LeadDetail = lazy(() =>
  import("@/features/leads/leads").then((module) => ({
    default: module.LeadDetail,
  })),
);
const Subscribers = lazy(() => import("@/features/subscribers/subscribers"));
const Activity = lazy(() => import("@/features/activity/activity"));
const CrmPipeline = lazy(() => import("@/features/crm/pipeline"));
const CrmInbox = lazy(() => import("@/features/crm/inbox"));
const CrmContacts = lazy(() => import("@/features/crm/contacts"));
const CrmSettings = lazy(() => import("@/features/crm/settings"));
const NotFound = lazy(() =>
  import("@/components/layout/shell").then((module) => ({
    default: module.NotFound,
  })),
);
function LoadingBoundary() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Outlet />
    </Suspense>
  );
}
function RouteError() {
  const error = useRouteError();
  return (
    <main className="mx-auto max-w-lg p-8">
      <ErrorState error={error} retry={() => window.location.reload()} />
    </main>
  );
}
const basename = import.meta.env.BASE_URL.replace(/\/$/, "") || "/";
export const router = createBrowserRouter([
  {
    element: <LoadingBoundary />,
    errorElement: <RouteError />,
    children: [
      { path: "/login", element: <Login /> },
      {
        element: <ProtectedRoute />,
        children: [
          {
            element: <Shell />,
            children: [
              { index: true, element: <Navigate to="/dashboard" replace /> },
              {
                path: "/workspace",
                element: <Navigate to="/dashboard" replace />,
              },
              { path: "/dashboard", element: <Dashboard /> },
              { path: "/properties", element: <Catalog /> },
              { path: "/properties/new", element: <PropertyForm /> },
              { path: "/properties/:id", element: <PropertyDetail /> },
              { path: "/properties/:id/edit", element: <PropertyForm /> },
              { path: "/reviews", element: <Reviews /> },
              { path: "/reviews/:id", element: <Reviews /> },
              { path: "/users", element: <Users /> },
              { path: "/users/:id", element: <UserDetail /> },
              { path: "/appointments", element: <Appointments /> },
              { path: "/appointments/:id", element: <AppointmentDetail /> },
              { path: "/leads", element: <Leads /> },
              { path: "/leads/:id", element: <LeadDetail /> },
              { path: "/crm", element: <Navigate to="/crm/pipeline" replace /> },
              { path: "/crm/pipeline", element: <CrmPipeline /> },
              { path: "/crm/inbox", element: <CrmInbox /> },
              { path: "/crm/contacts", element: <CrmContacts /> },
              { path: "/crm/settings", element: <CrmSettings /> },
              { path: "/subscribers", element: <Subscribers /> },
              { path: "/activity", element: <Activity /> },
              { path: "*", element: <NotFound /> },
            ],
          },
        ],
      },
    ],
  },
], { basename });
