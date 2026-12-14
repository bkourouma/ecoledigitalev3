"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { formatLocale } from "@/platform/i18n/format-locale";
import { useState } from "react";
import { motion } from "framer-motion";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Badge,
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ecoledigitale/ui";
import {
  Calendar,
  Clock,
  TrendingUp,
  TrendingDown,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  User,
  BarChart3,
  CalendarDays,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from "recharts";

// Mock data - in real app, this would come from API
const attendanceData = {
  summary: {
    totalSessions: 45,
    presentCount: 38,
    absentCount: 4,
    lateCount: 2,
    excusedCount: 1,
    attendancePercentage: 84.4,
    consecutiveAbsences: 0,
  },
  recentSessions: [
    {
      id: "1",
      date: "2024-08-19",
      time: "09:00",
      get course() { return tx("screens.common.mathematiques"); },
      get teacher() { return tx("screens.gDashboard.attendance.student.page.profMartin"); },
      status: "present",
      get location() { return tx("screens.gDashboard.attendance.student.page.salleA101"); },
    },
    {
      id: "2",
      date: "2024-08-18",
      time: "14:00",
      get course() { return tx("screens.common.physique"); },
      teacher: "Prof. Durand",
      status: "late",
      location: "Laboratoire",
      arrivalTime: "14:15",
    },
    {
      id: "3",
      date: "2024-08-17",
      time: "10:00",
      get course() { return tx("screens.gDashboard.attendance.student.page.chimie"); },
      teacher: "Prof. Bernard",
      status: "present",
      location: "Salle B203",
    },
    {
      id: "4",
      date: "2024-08-16",
      time: "08:00",
      get course() { return tx("screens.gDashboard.attendance.student.page.anglais"); },
      teacher: "Prof. Smith",
      status: "absent",
      location: "Salle C105",
    },
  ],
  monthlyTrend: [
    { get month() { return tx("screens.common.jan"); }, rate: 92 },
    { get month() { return tx("screens.common.fev"); }, rate: 88 },
    { get month() { return tx("screens.common.mar"); }, rate: 85 },
    { get month() { return tx("screens.common.avr"); }, rate: 90 },
    { get month() { return tx("screens.common.mai"); }, rate: 87 },
    { get month() { return tx("screens.common.jun"); }, rate: 84 },
  ],
  weeklyPattern: [
    { get day() { return tx("screens.common.lun"); }, rate: 95 },
    { get day() { return tx("screens.common.mar"); }, rate: 88 },
    { get day() { return tx("screens.common.mer"); }, rate: 82 },
    { get day() { return tx("screens.common.jeu"); }, rate: 90 },
    { get day() { return tx("screens.common.ven"); }, rate: 78 },
  ],
};

const pieData = [
  { get name() { return tx("screens.common.present"); }, value: attendanceData.summary.presentCount, color: "#10b981" },
  { get name() { return tx("screens.common.absent"); }, value: attendanceData.summary.absentCount, color: "#ef4444" },
  { get name() { return tx("screens.common.retard"); }, value: attendanceData.summary.lateCount, color: "#f59e0b" },
  { get name() { return tx("screens.common.excuse"); }, value: attendanceData.summary.excusedCount, color: "#3b82f6" },
];

const StudentAttendancePage = () => {
  const [selectedPeriod, setSelectedPeriod] = useState("current");

  const getStatusColor = (status: string) => {
    switch (status) {
      case "present": return "bg-green-100 text-green-800 border-green-200";
      case "absent": return "bg-red-100 text-red-800 border-red-200";
      case "late": return "bg-yellow-100 text-yellow-800 border-yellow-200";
      case "excused": return "bg-blue-100 text-blue-800 border-blue-200";
      default: return "bg-gray-100 text-gray-800 border-gray-200";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "present": return <CheckCircle2 className="h-4 w-4" />;
      case "absent": return <XCircle className="h-4 w-4" />;
      case "late": return <AlertTriangle className="h-4 w-4" />;
      case "excused": return <CheckCircle2 className="h-4 w-4" />;
      default: return <AlertTriangle className="h-4 w-4" />;
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "present": return tx("screens.common.present");
      case "absent": return tx("screens.common.absent");
      case "late": return tx("screens.common.retard");
      case "excused": return tx("screens.common.excuse");
      default: return status;
    }
  };

  return (
    <div className="container mx-auto p-6 max-w-7xl">
      {/* Page Header */}
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="mb-8"
      >
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-bold gradient-text mb-2 whitespace-nowrap text-2xl leading-tight md:text-3xl">
              {tx("screens.gDashboard.attendance.student.page.monSuiviDePresence")}
            </h1>
            <p className="text-muted-foreground whitespace-nowrap text-sm md:text-base">
              {tx("screens.gDashboard.attendance.student.page.consultezVotreHistoriqueDePresenceEt")}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <Select value={selectedPeriod} onValueChange={setSelectedPeriod}>
              <SelectTrigger className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="current">{tx("screens.common.periodeActuelle")}</SelectItem>
                <SelectItem value="semester">{tx("screens.common.ceSemestre")}</SelectItem>
                <SelectItem value="year">{tx("screens.common.cetteAnnee")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </motion.div>

      {/* Summary Cards */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.6 }}
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8"
      >
        <Card variant="glass" hover>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{tx("screens.gDashboard.attendance.student.page.tauxDePresence")}</p>
                <p className="text-2xl font-bold text-green-600">
                  {attendanceData.summary.attendancePercentage}%
                </p>
              </div>
              <div className="p-3 bg-green-100 rounded-full">
                <TrendingUp className="h-6 w-6 text-green-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card variant="glass" hover>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{tx("screens.gDashboard.attendance.student.page.sessionsTotales")}</p>
                <p className="text-2xl font-bold text-blue-600">
                  {attendanceData.summary.totalSessions}
                </p>
              </div>
              <div className="p-3 bg-blue-100 rounded-full">
                <Calendar className="h-6 w-6 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card variant="glass" hover>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{tx("screens.common.presences")}</p>
                <p className="text-2xl font-bold text-green-600">
                  {attendanceData.summary.presentCount}
                </p>
              </div>
              <div className="p-3 bg-green-100 rounded-full">
                <CheckCircle2 className="h-6 w-6 text-green-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card variant="glass" hover>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{tx("screens.common.absences")}</p>
                <p className="text-2xl font-bold text-red-600">
                  {attendanceData.summary.absentCount}
                </p>
              </div>
              <div className="p-3 bg-red-100 rounded-full">
                <XCircle className="h-6 w-6 text-red-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Monthly Trend */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.4, duration: 0.6 }}
        >
          <Card variant="glass">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5" />
                {tx("screens.common.evolutionMensuelle")}
              </CardTitle>
              <CardDescription>{tx("screens.gDashboard.attendance.student.page.tauxDePresenceParMois")}</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={attendanceData.monthlyTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis 
                    dataKey="month" 
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={12}
                  />
                  <YAxis 
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={12}
                    domain={[0, 100]}
                  />
                  <Tooltip 
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                    }}
                    formatter={(value) => [`${value}%`, tx("screens.common.tauxDePresence")]}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="rate" 
                    stroke="#3b82f6" 
                    strokeWidth={3}
                    dot={{ fill: '#3b82f6', strokeWidth: 2, r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </motion.div>

        {/* Attendance Distribution */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.4, duration: 0.6 }}
        >
          <Card variant="glass">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                {tx("screens.gDashboard.attendance.student.page.repartitionDesPresences")}
              </CardTitle>
              <CardDescription>{tx("screens.gDashboard.attendance.student.page.distributionParStatut")}</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex justify-center space-x-4 mt-4">
                {pieData.map((item, index) => (
                  <div key={index} className="flex items-center space-x-2">
                    <div 
                      className="w-3 h-3 rounded-full" 
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-sm text-muted-foreground">{item.name}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Recent Sessions */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6, duration: 0.6 }}
      >
        <Card variant="glass">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5" />
              {tx("screens.common.sessionsRecentes")}
            </CardTitle>
            <CardDescription>{tx("screens.gDashboard.attendance.student.page.historiqueDeVosDernieresSessionsDe")}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {attendanceData.recentSessions.map((session) => (
                <div key={session.id} className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center gap-4">
                    <div className="flex flex-col items-center">
                      <span className="text-sm font-medium">
                        {new Date(session.date).toLocaleDateString(formatLocale(), { day: '2-digit' })}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {new Date(session.date).toLocaleDateString(formatLocale(), { month: 'short' })}
                      </span>
                    </div>
                    <div className="flex-1">
                      <h4 className="font-medium">{session.course}</h4>
                      <p className="text-sm text-muted-foreground">
                        {session.teacher} • {session.time} • {session.location}
                      </p>
                      {session.arrivalTime && (
                        <p className="text-xs text-yellow-600">
                          {txn("screens.gDashboard.attendance.student.page.arriveA", { arrivalTime: session.arrivalTime })}
                        </p>
                      )}
                    </div>
                  </div>
                  <Badge 
                    variant="outline" 
                    className={`${getStatusColor(session.status)} flex items-center gap-1`}
                  >
                    {getStatusIcon(session.status)}
                    {getStatusLabel(session.status)}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
};

export default StudentAttendancePage;
