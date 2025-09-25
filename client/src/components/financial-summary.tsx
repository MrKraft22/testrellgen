import { Plus, Minus, DollarSign, TrendingUp, Building, Home, User, Target } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Partner } from "@shared/schema";

interface FinancialSummaryProps {
  partner: Partner;
  className?: string;
}

interface FinancialItemProps {
  icon: React.ElementType;
  label: string;
  amount: number;
  type: "income" | "expense";
}

function FinancialItem({ icon: Icon, label, amount, type }: FinancialItemProps) {
  const isIncome = type === "income";
  const colorClasses = isIncome 
    ? "bg-green-50 border-green-100 text-green-600" 
    : "bg-red-50 border-red-100 text-red-600";

  return (
    <div className={`flex items-center justify-between p-3 rounded-lg border ${colorClasses}`}>
      <div className="flex items-center space-x-3">
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
          isIncome ? "bg-green-100" : "bg-red-100"
        }`}>
          <Icon className={`w-4 h-4 ${isIncome ? "text-green-600" : "text-red-600"}`} />
        </div>
        <span className="font-medium text-gray-700">{label}</span>
      </div>
      <span className={`font-semibold ${isIncome ? "text-green-600" : "text-red-600"}`}>
        ${amount.toLocaleString()}
      </span>
    </div>
  );
}

export default function FinancialSummary({ partner, className = "" }: FinancialSummaryProps) {
  const totalIncome = Number(partner.activeIncome || 0) + 
                     Number(partner.passiveIncome || 0) + 
                     Number(partner.investmentReturns || 0);

  const totalExpenses = Number(partner.basicExpenses || 0) + 
                       Number(partner.personalExpenses || 0) + 
                       Number(partner.investments || 0);

  const freeCapital = totalIncome - totalExpenses;

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Income Section */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-semibold text-gray-900 flex items-center">
            <Plus className="w-5 h-5 text-green-500 mr-2" />
            Income
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="space-y-3">
            <FinancialItem
              icon={Building}
              label="Active Income"
              amount={Number(partner.activeIncome || 0)}
              type="income"
            />
            <FinancialItem
              icon={Home}
              label="Passive Income"
              amount={Number(partner.passiveIncome || 0)}
              type="income"
            />
            <FinancialItem
              icon={TrendingUp}
              label="Investment Returns"
              amount={Number(partner.investmentReturns || 0)}
              type="income"
            />
          </div>
          <div className="mt-4 pt-3 border-t border-gray-200">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-gray-900">Total Income</span>
              <span className="font-bold text-lg text-green-600">
                ${totalIncome.toLocaleString()}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Expenses Section */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-semibold text-gray-900 flex items-center">
            <Minus className="w-5 h-5 text-red-500 mr-2" />
            Expenses
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="space-y-3">
            <FinancialItem
              icon={Home}
              label="Basic Expenses"
              amount={Number(partner.basicExpenses || 0)}
              type="expense"
            />
            <FinancialItem
              icon={User}
              label="Personal Expenses"
              amount={Number(partner.personalExpenses || 0)}
              type="expense"
            />
            <FinancialItem
              icon={Target}
              label="Investments"
              amount={Number(partner.investments || 0)}
              type="expense"
            />
          </div>
          <div className="mt-4 pt-3 border-t border-gray-200">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-gray-900">Total Expenses</span>
              <span className="font-bold text-lg text-red-600">
                ${totalExpenses.toLocaleString()}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Free Capital Summary */}
      <Card className={`${freeCapital >= 0 ? 'bg-blue-50 border-blue-200' : 'bg-red-50 border-red-200'}`}>
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
                freeCapital >= 0 ? 'bg-blue-100' : 'bg-red-100'
              }`}>
                <DollarSign className={`w-6 h-6 ${freeCapital >= 0 ? 'text-blue-600' : 'text-red-600'}`} />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">Free Capital</h3>
                <p className="text-sm text-gray-600">Available for goals</p>
              </div>
            </div>
            <div className="text-right">
              <span className={`text-3xl font-bold ${freeCapital >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                ${Math.abs(freeCapital).toLocaleString()}
              </span>
              {freeCapital < 0 && (
                <p className="text-sm text-red-500 mt-1">Deficit</p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}