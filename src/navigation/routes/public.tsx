import type { RouteObject } from 'react-router-dom';

// Auth
import AdminLogin from '@/pages/public/auth/admin/login';
import ForgotPassword from '@/pages/public/auth/user/forgot-password';
import Login from '@/pages/public/auth/user/login';
import Otp from '@/pages/public/auth/user/otp';
import ResetPassword from '@/pages/public/auth/user/reset-password';
import Signup from '@/pages/public/auth/user/signup';
import VendorForgotPassword from '@/pages/public/auth/vendor/forgot-password';
import VendorLogin from '@/pages/public/auth/vendor/login';
import VendorOtp from '@/pages/public/auth/vendor/otp';
import VendorResetPassword from '@/pages/public/auth/vendor/reset-password';
import VendorSignup from '@/pages/public/auth/vendor/signup';

// Staff auth
import StaffLogin from '@/pages/public/auth/staff/login';
import StaffForgotPassword from '@/pages/public/auth/staff/forgot-password';
import StaffResetPassword from '@/pages/public/auth/staff/reset-password';

// Public pages
import AboutRhace from '@/pages/public/about';
import ClubPage from '@/pages/public/clubs';
import ContactRhace from '@/pages/public/contact';
import CookiesPage from '@/pages/public/cookies';
import DiscoverPage from '@/pages/public/discover';
import HelpCenterRhace from '@/pages/public/faq';
import HotelsPage from '@/pages/public/hotels';
import MenuPage from '@/pages/public/menus';
import NotFound from '@/pages/public/not-found';
import PrivacyPolicy from '@/pages/public/privacy-policy';
import ReservationHomePage from '@/pages/public/home';
import ConfirmationPage from '@/pages/public/confirmation';
import RestaurantsPage from '@/pages/public/restaurants';
import ReserveBlueprintPage from '@/pages/public/reserve';
import SearchPage from '@/pages/public/search';
import Terms from '@/pages/public/terms';
import VendornHomePage from '@/pages/public/partner';

import AcceptInvitePage from '@/pages/vendor-staff/accept-invite';

import PaystackCallback from '@/components/PaystackCallback';
import QrRedirectPage from '@/pages/public/qr-redirect';
import TableOrderPage from '@/pages/public/table-order';
import StayGate from '@/pages/public/stay/StayGate';
import StayPaymentComplete from '@/pages/public/stay/StayPaymentComplete';
import StayResume from '@/pages/public/stay/StayResume';

export const publicRoutes: RouteObject[] = [
  // Home / Info Pages
  { path: '/', element: <ReservationHomePage /> },
  { path: '/about', element: <AboutRhace /> },
  { path: '/contact', element: <ContactRhace /> },
  { path: '/faq', element: <HelpCenterRhace /> },
  { path: '/terms', element: <Terms /> },
  { path: '/cookies', element: <CookiesPage /> },
  { path: '/privacy-policy', element: <PrivacyPolicy /> },
  { path: '/partner', element: <VendornHomePage /> },
  { path: '/discover', element: <DiscoverPage /> },
  { path: '/search', element: <SearchPage /> },

  // Authentication Routes
  {
    path: '/auth',
    children: [
      {
        path: 'user',
        children: [
          { path: 'signup', element: <Signup /> },
          { path: 'login', element: <Login /> },
          { path: 'forgot-password', element: <ForgotPassword /> },
          { path: 'reset-password', element: <ResetPassword /> },
          { path: 'otp', element: <Otp /> },
        ],
      },
      {
        path: 'vendor',
        children: [
          { index: true, element: <VendorLogin /> },
          { path: 'signup', element: <VendorSignup /> },
          { path: 'login', element: <VendorLogin /> },
          { path: 'forgot-password', element: <VendorForgotPassword /> },
          { path: 'reset-password', element: <VendorResetPassword /> },
          { path: 'otp', element: <VendorOtp /> },
        ],
      },
      {
        path: 'admin',
        children: [{ path: 'login', element: <AdminLogin /> }],
      },
      {
        path: 'staff',
        children: [
          { index: true, element: <StaffLogin /> },
          { path: 'login', element: <StaffLogin /> },
          { path: 'forgot-password', element: <StaffForgotPassword /> },
          { path: 'reset-password', element: <StaffResetPassword /> },
        ],
      },
    ],
  },

  { path: '/menus/:id', element: <MenuPage /> },

  // Confirmation (UnitReservation engine)
  { path: '/restaurants/confirmation/:id', element: <ConfirmationPage /> },
  { path: '/clubs/confirmation/:id', element: <ConfirmationPage /> },
  { path: '/hotels/confirmation/:id', element: <ConfirmationPage /> },

  // Restaurants
  { path: '/restaurants/:id/reserve/:blueprintId', element: <ReserveBlueprintPage /> },
  { path: '/restaurants/:id', element: <RestaurantsPage /> },

  // Clubs
  { path: '/clubs/:id/reserve/:blueprintId', element: <ReserveBlueprintPage /> },
  { path: '/clubs/:id', element: <ClubPage /> },

  // Hotels
  { path: '/hotels/:id/reserve/:blueprintId', element: <ReserveBlueprintPage /> },
  { path: '/hotels/:id', element: <HotelsPage /> },

  // Payment provider return (Paystack or Monnify). The old path stays for
  // payments already in flight; new code can use /payment/callback.
  { path: '/paystack/callback', element: <PaystackCallback /> },
  { path: '/payment/callback', element: <PaystackCallback /> },
  { path: '/q/:token', element: <QrRedirectPage /> },
  { path: '/t/:token', element: <TableOrderPage /> },

  // Phase 1 guest stay app (own token storage; never AuthContext).
  // Phase 8: installed-app start page (more specific than /stay/:token).
  { path: '/stay/resume', element: <StayResume /> },
  { path: '/stay/:token', element: <StayGate /> },
  // Phase 6: return page for desk-sent room-bill payment links.
  { path: '/stay-payment/complete', element: <StayPaymentComplete /> },

  // Staff invitation onboarding — must stay public: the invitee has no session yet.
  { path: '/vendor-staff/accept-invite', element: <AcceptInvitePage /> },

  // 404
  { path: '*', element: <NotFound /> },
];
