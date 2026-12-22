import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Header from "./components/Header";
import Footer from "./components/Footer";
import Index from "./pages/Index";
import About from "./pages/About";
import Services from "./pages/Services";
import Products from "./pages/Products";
import Partners from "./pages/Partners";
import Contact from "./pages/Contact";
import Articles from "./pages/Articles";
import Article from "./pages/Article";
import NotFound from "./pages/NotFound";
import FarmClubOverview from "./pages/farm-club/Overview";
import FarmClubMembership from "./pages/farm-club/Membership";
import FarmClubPoultry from "./pages/farm-club/Poultry";
import FarmClubDairy from "./pages/farm-club/DairyLivestock";
import FarmClubCatalogue from "./pages/farm-club/Catalogue";
import { CollectiveBuy, PreBook, ProductDrops, Rewards } from "./pages/farm-club/CampaignPages";
import FarmClubRegister from "./pages/farm-club/Register";
import FarmClubLogin from "./pages/farm-club/Login";
import FarmClubDashboard from "./pages/farm-club/Dashboard";
import FarmClubAdmin from "./pages/farm-club/Admin";
import { Privacy, Terms } from "./pages/farm-club/Legal";
import { KnowledgeArticle, KnowledgeCentre } from "./pages/farm-club/Knowledge";
import AnalyticsBoot from "./components/farm-club/AnalyticsBoot";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AnalyticsBoot />
        <Header />
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/about" element={<About />} />
          <Route path="/services" element={<Services />} />
          <Route path="/products" element={<Products />} />
          <Route path="/partners" element={<Partners />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/articles" element={<Articles />} />
          <Route path="/articles/:slug" element={<Article />} />
          <Route path="/farm-club" element={<FarmClubOverview />} />
          <Route path="/farm-club/membership" element={<FarmClubMembership />} />
          <Route path="/farm-club/poultry" element={<FarmClubPoultry />} />
          <Route path="/farm-club/poultry-membership" element={<FarmClubPoultry />} />
          <Route path="/farm-club/dairy-livestock" element={<FarmClubDairy />} />
          <Route path="/farm-club/dairy-membership" element={<FarmClubDairy />} />
          <Route path="/farm-club/catalogue" element={<FarmClubCatalogue />} />
          <Route path="/farm-club/pre-book" element={<PreBook />} />
          <Route path="/farm-club/reserve" element={<PreBook />} />
          <Route path="/farm-club/collective-buy" element={<CollectiveBuy />} />
          <Route path="/farm-club/group-buying" element={<CollectiveBuy />} />
          <Route path="/farm-club/product-drops" element={<ProductDrops />} />
          <Route path="/farm-club/import-drops" element={<ProductDrops />} />
          <Route path="/farm-club/rewards" element={<Rewards />} />
          <Route path="/farm-club/knowledge" element={<KnowledgeCentre />} />
          <Route path="/farm-club/knowledge/:slug" element={<KnowledgeArticle />} />
          <Route path="/farm-club/register" element={<FarmClubRegister />} />
          <Route path="/farm-club/join" element={<FarmClubRegister />} />
          <Route path="/farm-club/login" element={<FarmClubLogin />} />
          <Route path="/farm-club/dashboard" element={<FarmClubDashboard />} />
          <Route path="/farm-club/admin" element={<FarmClubAdmin />} />
          <Route path="/farm-club/terms" element={<Terms />} />
          <Route path="/farm-club/privacy" element={<Privacy />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
        <Footer />
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
