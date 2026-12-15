"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { BentoSpotlight } from "@/components/ui/bento-spotlight";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { CloudinaryUploader } from "@/components/shared/cloudinary-uploader";

export default function LeagueSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [league, setLeague] = useState({
    name: "",
    shortName: "",
    logoUrl: "",
    logoPublicId: "",
    description: "",
    city: "",
    country: "",
    contactEmail: "",
    contactPhone: "",
    currentSeason: "2026",
  });
  const [settings, setSettings] = useState({
    currencySymbol: "₹",
    playerRegistrationOpen: true,
    defaultPurse: 10000000,
    defaultMinSquadSize: 11,
    defaultMaxSquadSize: 18,
    defaultMaxOverseas: 4,
    defaultBidIncrement: 100000,
    defaultAuctionTimerSec: 30,
    defaultAntiSnipeSec: 15,
    defaultOversPerInnings: 20,
    freeHitOnNoBall: true,
  });

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/public/league").then((r) => r.json()),
      fetch("/api/v1/league/settings").then((r) => r.json()),
    ])
      .then(([pub, setRes]) => {
        if (pub.success && pub.data?.league) {
          setLeague((prev) => ({
            ...prev,
            ...pub.data.league,
            logoUrl: pub.data.league.logoUrl ?? "",
          }));
        }
        if (setRes.success && setRes.data?.settings) {
          setSettings((prev) => ({ ...prev, ...setRes.data.settings }));
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function saveLeague(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/v1/league", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...league,
          logoUrl: league.logoUrl || null,
          logoPublicId: league.logoPublicId || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error?.message ?? "Save failed");
      toast.success("League profile updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save league");
    } finally {
      setSaving(false);
    }
  }

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/v1/league/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error?.message ?? "Save failed");
      toast.success("League configuration saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save configuration");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="text-sm text-slate-400">Loading league configuration...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">League & Configuration</h1>
        <p className="text-sm text-slate-400">
          Manage branding, registration status, and default tournament/auction rules.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <BentoSpotlight>
          <h2 className="font-display mb-4 text-lg font-bold text-white">League Profile</h2>
          <form onSubmit={saveLeague} className="space-y-4">
            <CloudinaryUploader
              folder="league"
              value={league.logoUrl}
              label="League Logo"
              onUploaded={({ url, publicId }) =>
                setLeague((p) => ({ ...p, logoUrl: url, logoPublicId: publicId }))
              }
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>League Name</Label>
                <Input
                  value={league.name}
                  onChange={(e) => setLeague({ ...league, name: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Short Name</Label>
                <Input
                  value={league.shortName}
                  onChange={(e) => setLeague({ ...league, shortName: e.target.value })}
                  required
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label>Season</Label>
                <Input
                  value={league.currentSeason}
                  onChange={(e) => setLeague({ ...league, currentSeason: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>City</Label>
                <Input
                  value={league.city}
                  onChange={(e) => setLeague({ ...league, city: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Country</Label>
                <Input
                  value={league.country}
                  onChange={(e) => setLeague({ ...league, country: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Description</Label>
              <Textarea
                value={league.description}
                onChange={(e) => setLeague({ ...league, description: e.target.value })}
              />
            </div>
            <Button type="submit" disabled={saving}>
              Save League Profile
            </Button>
          </form>
        </BentoSpotlight>

        <BentoSpotlight>
          <h2 className="font-display mb-4 text-lg font-bold text-white">Operational Defaults</h2>
          <form onSubmit={saveSettings} className="space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <div>
                <div className="text-sm font-semibold text-white">Player Registration Open</div>
                <div className="text-xs text-slate-400">
                  Allow users to submit player applications
                </div>
              </div>
              <Switch
                checked={settings.playerRegistrationOpen}
                onCheckedChange={(checked) =>
                  setSettings({ ...settings, playerRegistrationOpen: checked })
                }
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Default Purse</Label>
                <Input
                  type="number"
                  value={settings.defaultPurse}
                  onChange={(e) =>
                    setSettings({ ...settings, defaultPurse: Number(e.target.value) })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Default Bid Increment</Label>
                <Input
                  type="number"
                  value={settings.defaultBidIncrement}
                  onChange={(e) =>
                    setSettings({ ...settings, defaultBidIncrement: Number(e.target.value) })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Min Squad Size</Label>
                <Input
                  type="number"
                  value={settings.defaultMinSquadSize}
                  onChange={(e) =>
                    setSettings({ ...settings, defaultMinSquadSize: Number(e.target.value) })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Max Squad Size</Label>
                <Input
                  type="number"
                  value={settings.defaultMaxSquadSize}
                  onChange={(e) =>
                    setSettings({ ...settings, defaultMaxSquadSize: Number(e.target.value) })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Timer (sec)</Label>
                <Input
                  type="number"
                  value={settings.defaultAuctionTimerSec}
                  onChange={(e) =>
                    setSettings({ ...settings, defaultAuctionTimerSec: Number(e.target.value) })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Default Overs / Innings</Label>
                <Input
                  type="number"
                  value={settings.defaultOversPerInnings}
                  onChange={(e) =>
                    setSettings({ ...settings, defaultOversPerInnings: Number(e.target.value) })
                  }
                />
              </div>
            </div>

            <Button type="submit" disabled={saving}>
              Save Configuration
            </Button>
          </form>
        </BentoSpotlight>
      </div>
    </div>
  );
}
