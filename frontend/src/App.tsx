import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import AdminLayout from "@/components/AdminLayout";
import PublicLayout from "@/components/PublicLayout";
import { Spinner } from "@/components/ui";
import Home from "@/pages/public/Home";

const About = lazy(() => import("@/pages/public/About"));
const Products = lazy(() => import("@/pages/public/Products"));
const Contact = lazy(() => import("@/pages/public/Contact"));
const Order = lazy(() => import("@/pages/public/Order"));
const Login = lazy(() => import("@/pages/admin/Login"));
const Dashboard = lazy(() => import("@/pages/admin/Dashboard"));
const Stock = lazy(() => import("@/pages/admin/Stock"));
const Orders = lazy(() => import("@/pages/admin/Orders"));
const Inventory = lazy(() => import("@/pages/admin/Inventory"));
const Finance = lazy(() => import("@/pages/admin/Finance"));
const Reports = lazy(() => import("@/pages/admin/Reports"));
const Activity = lazy(() => import("@/pages/admin/Activity"));
const Settings = lazy(() => import("@/pages/admin/Settings"));
const CustomerList = lazy(() => import("@/pages/admin/Customers").then((m) => ({ default: m.CustomerList })));
const CustomerDetail = lazy(() => import("@/pages/admin/Customers").then((m) => ({ default: m.CustomerDetail })));

const Loading = () => <div className="grid min-h-[60vh] place-items-center"><Spinner className="h-8 w-8 text-accent-500" /></div>;
function NotFound() { return <div className="grid min-h-[70vh] place-items-center px-6 text-center"><div><p className="font-display text-8xl font-bold text-accent-500">404</p><p className="mt-2 text-lg">This page does not exist.</p><a href="/" className="btn-dark mt-6">Go home</a></div></div>; }

export default function App() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<Home />} /><Route path="about" element={<About />} /><Route path="products" element={<Products />} />
          <Route path="contact" element={<Contact />} /><Route path="order" element={<Order />} />
        </Route>
        <Route path="admin/login" element={<Login />} />
        <Route path="admin" element={<AdminLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="slabs" element={<Stock category="slab" />} /><Route path="girders" element={<Stock category="girder" />} />
          <Route path="orders" element={<Orders />} /><Route path="inventory" element={<Inventory />} />
          <Route path="customers" element={<CustomerList />} /><Route path="customers/:id" element={<CustomerDetail />} />
          <Route path="finance" element={<Finance />} /><Route path="reports" element={<Reports />} />
          <Route path="activity" element={<Activity />} /><Route path="settings" element={<Settings />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
