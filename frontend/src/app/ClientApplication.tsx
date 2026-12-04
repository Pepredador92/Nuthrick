"use client";
import { AppointmentConfirmationPage } from "@/src/screens/AppointmentConfirmationPage";
import { APPOINTMENT_PATIENT_PATHS } from '../../../supabase/functions/_shared/appointment-links';
import { LegalAdminPage } from "../features/legal/LegalAdminPage";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createBrowserRouter, createRoutesFromElements, Outlet, Route, RouterProvider, useLocation } from "react-router-dom";
import { AuthProvider } from "@/src/features/auth/AuthProvider";
import { SignOutPage } from "@/src/features/auth/SignOutPage";
import {
  OnboardingGuard,
  RequireAuthentication,
} from "@/src/features/auth/RouteGuards";
import { PrivateLayout } from "@/src/layouts/PrivateLayout";
import {
  AuthCallbackPage,
  AuthPage,
  ForgotPasswordPage,
  ResetPasswordPage,
} from "@/src/screens/AuthPages";
import { DashboardPage } from "@/src/screens/DashboardPage";
import { PublicLandingClient } from "@/src/components/marketing/PublicLandingClient";
import { LegalPage } from "@/src/screens/LegalPage";
import { NotFoundPage } from "@/src/screens/NotFoundPage";
import { OnboardingPage } from "@/src/screens/OnboardingPage";
import { ProfilePage } from "@/src/screens/ProfilePage";
import { PublicProfilePage } from "@/src/screens/PublicProfilePage";
import { PatientsPage } from "@/src/screens/PatientsPage";
import { PatientDetailPage } from "@/src/screens/PatientDetailPage";
import { ConsultationPage } from "@/src/screens/ConsultationPage";
import { ConsultationTemplateEditorPage } from "@/src/screens/ConsultationTemplateEditorPage";
import { SettingsPage } from "@/src/screens/SettingsPage";
import { DietWorkshopPage } from "@/src/screens/DietWorkshopPage";
import { AgendaPage } from "@/src/screens/AgendaPage";
import { PublicBookingPage } from "@/src/screens/PublicBookingPage";
import { AgendaResponsePage } from "@/src/screens/AgendaResponsePage";
import { PatientPortalPage } from "@/src/screens/PatientPortalPage";
import { PatientPortalOwnerPage } from "@/src/screens/PatientPortalOwnerPage";
import { PatientMessagesPage } from "@/src/screens/PatientMessagesPage";

import { AccessProvider, AdminGuard, ProfessionalAccessGate } from '@/src/features/admin/AccessProvider';
import { AdminLayout } from '@/src/features/admin/AdminLayout';
import { AdminProspectsPage } from '@/src/features/prospects/AdminProspectsPage';
import { AdminSupportPage } from '@/src/features/support/AdminSupportPage';
import { AdminHome, ProfessionalsPage, PlansPage, PlanEditorPage, CreditsPage } from '@/src/features/admin/AdminPages';
import { ProfessionalPage } from '@/src/features/admin/ProfessionalPage';
import { CommercialPlansPage } from '@/src/features/admin/CommercialPlansPage';
import { PromotionsPage, PromotionEditorPage, SubscriptionsPage, PaymentsPage, BillingSettingsPage } from '@/src/features/billing/AdminBillingPages';
import { MyCreditsPage } from '@/src/features/billing/MyCreditsPage';
import { CreditPackagesPage, CreditPackageEditorPage, CreditPurchasesPage } from '@/src/features/billing/AdminCreditsPages';
import { MyPlanPage } from '@/src/features/billing/MyPlanPage';
import { RegistrationTrialWelcome } from '@/src/features/billing/RegistrationTrialWelcome';
import { registrationTrialPath } from '@/src/features/billing/registrationTrial';
import { PreLiveReadinessPage } from '@/src/features/billing/PreLiveReadinessPage';
import { OperationsPage } from '@/src/features/billing/OperationsPage';
import { CodesPage } from '@/src/features/admin/CodesPage';
import { LegalAcceptanceGate } from '@/src/features/legal/LegalAcceptanceGate';
import { trackSiteVisit } from '@/src/services/siteAnalytics';
import { ThemeSwitcher } from '@/src/features/theme/ThemeSwitcher';
import { AcademyPage } from '@/src/features/training/AcademyPage';
import { TrainingAdminPage } from '@/src/features/training/TrainingAdminPage';
import { AnnouncementsAdminPage } from '@/src/features/announcements/AnnouncementsAdminPage';
import { SimulatorAdminPage } from '@/src/features/simulator/SimulatorAdminPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);
  return null;
}

function SiteVisitTracker() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    trackSiteVisit(`${pathname}${search}`);
  }, [pathname, search]);
  return null;
}

function PublicThemeControl() {
  const { pathname } = useLocation();
  if (pathname.startsWith('/app') || pathname.startsWith('/admin') || pathname === '/mi-espacio') return null;
  return <div className={`nuth-public-theme-control${/^\/(login|register|forgot-password|reset-password)$/.test(pathname) ? ' is-auth' : ''}`}><ThemeSwitcher compact /></div>;
}


export function ClientApplication() {
  const isBrowser = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );
  if (!isBrowser)
    return <div className="min-h-screen bg-[#f7f8f4]" aria-hidden="true" />;

  return <BrowserApplication />;
}

function ApplicationLayout() {
  return <AuthProvider>
        <AccessProvider>
        <ScrollToTop />
        <SiteVisitTracker />
        <PublicThemeControl />
        <Outlet />
        </AccessProvider>
      </AuthProvider>;
}

function BrowserApplication() {
  const [router] = useState(() => createBrowserRouter(createRoutesFromElements(
        <Route element={<ApplicationLayout />}>
          <Route path="/" element={<PublicLandingClient />} />
          <Route path="/planes" element={<CommercialPlansPage />} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/register" element={<AuthPage mode="register" />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/auth/callback" element={<AuthCallbackPage />} />
          <Route path={registrationTrialPath} element={<RegistrationTrialWelcome />} />
          <Route path="/logout" element={<SignOutPage />} />
          <Route element={<OnboardingGuard />}>
            <Route path="/onboarding" element={<OnboardingPage />} />
          </Route>
          <Route element={<AdminGuard />}>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminHome />} />
              <Route path="simulator" element={<SimulatorAdminPage />} />
              <Route path="support" element={<AdminSupportPage />} />
              <Route path="prospects" element={<AdminProspectsPage />} />
              <Route path="training" element={<TrainingAdminPage />} />
              <Route path="announcements" element={<AnnouncementsAdminPage />} />
              <Route path="professionals" element={<ProfessionalsPage />} />
              <Route path="professionals/:professionalId" element={<ProfessionalPage />} />
              <Route path="plans" element={<PlansPage />} />
              <Route path="plans/:planId" element={<PlanEditorPage />} />
              <Route path="access" element={<ProfessionalsPage accessMode />} />
              <Route path="access/codes" element={<CodesPage />} />
              <Route path="credits" element={<CreditsPage />} />
              <Route path="credits/packages" element={<CreditPackagesPage />} />
              <Route path="credits/packages/new" element={<CreditPackageEditorPage />} />
              <Route path="credits/packages/:packageId" element={<CreditPackageEditorPage />} />
              <Route path="credits/purchases" element={<CreditPurchasesPage />} />
              <Route path="promotions" element={<PromotionsPage />} />
              <Route path="promotions/new" element={<PromotionEditorPage />} />
              <Route path="promotions/:campaignId" element={<PromotionEditorPage />} />
              <Route path="subscriptions" element={<SubscriptionsPage />} />
              <Route path="payments" element={<PaymentsPage />} />
              <Route path="billing" element={<BillingSettingsPage />} />
              <Route path="readiness" element={<PreLiveReadinessPage />} />
              <Route path="legal/:key" element={<LegalAdminPage />} />
              <Route path="operations" element={<OperationsPage />} />
            </Route>
          </Route>
          <Route element={<RequireAuthentication />}>
            <Route path="/app" element={<LegalAcceptanceGate source="onboarding"><PrivateLayout /></LegalAcceptanceGate>}>
              <Route path="my-plan" element={<MyPlanPage />} />
              <Route path="credits" element={<MyCreditsPage />} />
              <Route path="academy" element={<AcademyPage />} />
              <Route element={<ProfessionalAccessGate />}>
              <Route index element={<DashboardPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="agenda" element={<AgendaPage />} />
              <Route path="messages" element={<PatientMessagesPage />} />
              <Route path="patients" element={<PatientsPage />} />
              <Route path="patients/:patientId/portal" element={<PatientPortalOwnerPage />} />
              <Route
                path="patients/:patientId"
                element={<PatientDetailPage />}
              />
              <Route
                path="patients/:patientId/consultations/new"
                element={<ConsultationPage />}
              />
              <Route
                path="patients/:patientId/consultations/:consultationId"
                element={<ConsultationPage />}
              />
              <Route
                path="consultation-templates/:consultationType"
                element={<ConsultationTemplateEditorPage />}
              />
              <Route path="diet-workshop" element={<DietWorkshopPage />} />
              <Route path="diet-workshop/:dietPlanId" element={<DietWorkshopPage />} />
              </Route>
            </Route>
          </Route>
          <Route path="/p/:slug" element={<PublicProfilePage />} />
          <Route path="/p/:slug/agendar" element={<PublicBookingPage />} />
          <Route path="/p/:slug/agendar/datos" element={<PublicBookingPage />} />
          {APPOINTMENT_PATIENT_PATHS.map(path=><Route key={path} path={path} element={<AppointmentConfirmationPage />}/>)}
          <Route path="/agenda/responder" element={<AgendaResponsePage />} />
          <Route path="/mi-espacio" element={<PatientPortalPage />} />
          <Route path="/privacy" element={<LegalPage type="privacy" />} />
          <Route path="/terms" element={<LegalPage type="terms" />} />
          <Route path="/refunds" element={<LegalPage type="refunds" />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>,
  )));
  return <RouterProvider router={router} />;
}
