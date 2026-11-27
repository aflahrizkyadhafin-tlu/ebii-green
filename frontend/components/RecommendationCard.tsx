"use client";

import { AlertTriangle, CheckCircle, Info, Zap } from "lucide-react";
import { AIRecommendation } from "@/data/mockRecommendations";
import { getRiskBg } from "@/lib/utils";

interface RecommendationCardProps {
  rec: AIRecommendation;
}

export default function RecommendationCard({ rec }: RecommendationCardProps) {
  const riskBg = getRiskBg(rec.riskLevel);

  const RiskIcon =
    rec.riskLevel === "Tinggi" ? AlertTriangle :
    rec.riskLevel === "Sedang" ? Zap :
    rec.riskLevel === "Rendah" ? Info :
    CheckCircle;

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-start gap-3">
          <div className={`p-2 rounded-lg ${
            rec.riskLevel === "Tinggi" ? "bg-red-100 text-red-600" :
            rec.riskLevel === "Sedang" ? "bg-amber-100 text-amber-600" :
            rec.riskLevel === "Rendah" ? "bg-emerald-100 text-emerald-600" :
            "bg-emerald-100 text-emerald-600"
          }`}>
            <RiskIcon className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-gray-800 leading-tight">{rec.detectedProblem}</h3>
            <p className="text-xs text-gray-400 mt-0.5">{rec.pondName}</p>
          </div>
        </div>
        <span className={`flex-shrink-0 inline-flex items-center gap-1 rounded-full border text-xs px-2.5 py-1 font-semibold ${riskBg}`}>
          {rec.riskLevel}
        </span>
      </div>

      <div className="mb-3">
        <p className="text-xs font-medium text-gray-500 mb-1.5">Parameter Penyebab:</p>
        <div className="flex flex-wrap gap-1.5">
          {rec.causedBy.map((c, i) => (
            <span key={i} className="text-xs bg-gray-50 border border-gray-200 text-gray-600 px-2 py-0.5 rounded-md">
              {c}
            </span>
          ))}
        </div>
      </div>

      <div className="mb-3">
        <p className="text-xs font-medium text-gray-500 mb-1.5">Rekomendasi Tindakan:</p>
        <ul className="space-y-1">
          {rec.actions.map((action, i) => (
            <li key={i} className="flex items-start gap-2 text-xs text-gray-700">
              <span className="flex-shrink-0 w-4 h-4 bg-teal-100 text-teal-700 rounded-full flex items-center justify-center text-[10px] font-bold mt-0.5">
                {i + 1}
              </span>
              {action}
            </li>
          ))}
        </ul>
      </div>

      <div className="pt-3 border-t border-gray-50">
        <p className="text-xs text-gray-500">
          <span className="font-medium text-teal-700">Estimasi Dampak: </span>
          {rec.estimatedImpact}
        </p>
      </div>
    </div>
  );
}
