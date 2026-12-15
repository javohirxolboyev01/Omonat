import { lazy } from 'react';
import { createBrowserRouter } from 'react-router';
import { UserRole } from '@omonat/constants';
import { AdminLayout } from '../layouts/AdminLayout';
import { MainLayout } from '../layouts/MainLayout';
import { RequireRole } from '../guards/RequireRole';
import { RouteError } from './RouteError';

// Route-level code splitting: each page is its own chunk.
const page = <K extends string>(loader: () => Promise<Record<K, React.ComponentType>>, name: K) =>
  lazy(() => loader().then((m) => ({ default: m[name] })));

const HomePage = page(() => import('@/pages/home'), 'HomePage');
const SearchPage = page(() => import('@/pages/search'), 'SearchPage');
const LostPage = page(() => import('@/pages/lost'), 'LostPage');
const FoundPage = page(() => import('@/pages/found'), 'FoundPage');
const ListingDetailsPage = page(() => import('@/pages/listing-details'), 'ListingDetailsPage');
const CreateListingPage = page(() => import('@/pages/create-listing'), 'CreateListingPage');
const EditListingPage = page(() => import('@/pages/create-listing'), 'EditListingPage');
const PaymentPage = page(() => import('@/pages/payment'), 'PaymentPage');
const PaymentsHistoryPage = page(() => import('@/pages/payment'), 'PaymentsHistoryPage');
const MyListingsPage = page(() => import('@/pages/my-listings'), 'MyListingsPage');
const FavoritesPage = page(() => import('@/pages/favorites'), 'FavoritesPage');
const NotificationsPage = page(() => import('@/pages/notifications'), 'NotificationsPage');
const ConversationsPage = page(() => import('@/pages/conversations'), 'ConversationsPage');
const ConversationPage = page(() => import('@/pages/conversations'), 'ConversationPage');
const NewChatPage = page(() => import('@/pages/conversations'), 'NewChatPage');
const ClaimsPage = page(() => import('@/pages/claims'), 'ClaimsPage');
const ProfilePage = page(() => import('@/pages/profile'), 'ProfilePage');
const SettingsPage = page(() => import('@/pages/settings'), 'SettingsPage');
const HelpPage = page(() => import('@/pages/help'), 'HelpPage');
const PoliciesPage = page(() => import('@/pages/policies'), 'PoliciesPage');
const PolicyPage = page(() => import('@/pages/policies'), 'PolicyPage');
const NotFoundPage = page(() => import('@/pages/not-found'), 'NotFoundPage');

const AdminDashboardPage = page(() => import('@/pages/admin'), 'AdminDashboardPage');
const AdminModerationPage = page(() => import('@/pages/admin'), 'AdminModerationPage');
const AdminListingsPage = page(() => import('@/pages/admin'), 'AdminListingsPage');
const AdminReportsPage = page(() => import('@/pages/admin'), 'AdminReportsPage');
const AdminUsersPage = page(() => import('@/pages/admin'), 'AdminUsersPage');
const AdminPaymentsPage = page(() => import('@/pages/admin'), 'AdminPaymentsPage');
const AdminCategoriesPage = page(() => import('@/pages/admin'), 'AdminCategoriesPage');
const AdminRegionsPage = page(() => import('@/pages/admin'), 'AdminRegionsPage');
const AdminPoliciesPage = page(() => import('@/pages/admin'), 'AdminPoliciesPage');
const AdminSettingsPage = page(() => import('@/pages/admin'), 'AdminSettingsPage');
const AdminAuditLogsPage = page(() => import('@/pages/admin'), 'AdminAuditLogsPage');

const adminOnly = (el: React.ReactNode) => <RequireRole role={UserRole.ADMIN}>{el}</RequireRole>;

export const router = createBrowserRouter([
  {
    element: <MainLayout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'search', element: <SearchPage /> },
      { path: 'lost', element: <LostPage /> },
      { path: 'found', element: <FoundPage /> },
      { path: 'listings/:id', element: <ListingDetailsPage /> },
      { path: 'listings/:id/edit', element: <EditListingPage /> },
      { path: 'listings/:id/pay', element: <PaymentPage /> },
      { path: 'listings/:id/chat', element: <NewChatPage /> },
      { path: 'create/:kind', element: <CreateListingPage /> },
      { path: 'my-listings', element: <MyListingsPage /> },
      { path: 'favorites', element: <FavoritesPage /> },
      { path: 'notifications', element: <NotificationsPage /> },
      { path: 'conversations', element: <ConversationsPage /> },
      { path: 'conversations/:id', element: <ConversationPage /> },
      { path: 'claims', element: <ClaimsPage /> },
      { path: 'payments', element: <PaymentsHistoryPage /> },
      { path: 'profile', element: <ProfilePage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: 'help', element: <HelpPage /> },
      { path: 'policies', element: <PoliciesPage /> },
      { path: 'policies/:key', element: <PolicyPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    path: 'admin',
    element: <AdminLayout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <AdminDashboardPage /> },
      { path: 'moderation', element: <AdminModerationPage /> },
      { path: 'listings', element: <AdminListingsPage /> },
      { path: 'reports', element: <AdminReportsPage /> },
      { path: 'users', element: <AdminUsersPage /> },
      { path: 'payments', element: adminOnly(<AdminPaymentsPage />) },
      { path: 'categories', element: adminOnly(<AdminCategoriesPage />) },
      { path: 'regions', element: adminOnly(<AdminRegionsPage />) },
      { path: 'policies', element: adminOnly(<AdminPoliciesPage />) },
      { path: 'settings', element: adminOnly(<AdminSettingsPage />) },
      { path: 'audit-logs', element: adminOnly(<AdminAuditLogsPage />) },
    ],
  },
]);
