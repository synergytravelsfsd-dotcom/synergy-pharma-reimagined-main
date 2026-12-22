import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Seo from "@/components/Seo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FarmClubHero, FarmClubSubnav } from "@/components/farm-club/FarmClubLayout";
import { farmClubApi } from "@/lib/farmClub/api";

const Login = () => {
  const navigate = useNavigate();
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    const result = await farmClubApi.login(mobile, password);
    setLoading(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    navigate("/farm-club/dashboard");
  };

  return (
    <div className="pt-24 min-h-screen">
      <Seo title="Farm Club Member Login | Synergy Pharma" description="Sign in to your Synergy Farm Club membership dashboard." path="/farm-club/login" noIndex />
      <FarmClubSubnav />
      <FarmClubHero eyebrow="Member Login" title="Sign in to Farm Club" description="Use the mobile number and password from your farm registration." />
      <section className="py-16">
        <div className="container mx-auto px-4 lg:px-8 max-w-md">
          <form onSubmit={onSubmit} className="bg-card border border-border rounded-2xl p-6 shadow-card space-y-4">
            {error && <p className="text-sm text-destructive">{error}</p>}
            <div>
              <Label htmlFor="mobile">Mobile number</Label>
              <Input id="mobile" value={mobile} onChange={(e) => setMobile(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            <Button type="submit" disabled={loading} className="w-full bg-accent text-accent-foreground hover:bg-gold-light font-semibold">
              {loading ? "Signing in..." : "Sign in"}
            </Button>
            <p className="text-sm text-muted-foreground">
              New farm? <Link to="/farm-club/register" className="text-secondary underline">Register here</Link>
            </p>
          </form>
        </div>
      </section>
    </div>
  );
};

export default Login;
