"use client";

import { tx, txn } from "@/platform/i18n/tx";
import React, { useEffect, useState, useMemo } from 'react';
import { useSession } from 'next-auth/react';
import { redirect } from 'next/navigation';
import {
  Award,
  BookOpen,
  Users,
  Save,
  Download,
  Upload,
  Calculator,
  Eye,
  Edit,
  Check,
  X,
  Plus,
  Loader2
} from 'lucide-react';
import { useTeacherSessions, useTeacherStudents } from '@/lib/hooks/use-professional-teacher';
import { SearchableSelect } from '@/components/SearchableSelect';
import { AntSelect } from "@/platform/ui/FormField";

/**
 * Année scolaire d'une cohorte, d'après sa date de début. Bascule au 1er
 * septembre, comme les requêtes du module professionnel : une même classe
 * doit porter la même année ici et côté administration.
 */
function anneeScolaireOf(date?: string | null): string {
  const d = date ? new Date(date) : null;
  if (!d || isNaN(d.getTime())) return '';
  const y = d.getMonth() >= 8 ? d.getFullYear() : d.getFullYear() - 1;
  return `${y}-${y + 1}`;
}

/**
 * Nom de classe porté par une ligne : le libellé de sa cohorte, amputé du
 * suffixe « — CODE UE ». Une classe pouvant porter plusieurs noms, c'est lui
 * qui identifie le groupe enseigné, pas la filière.
 */
function nomDeClasseOf(r: any): string {
  // Les cohortes exposent « libelle », la liste d'étudiants « session_libelle ».
  const lib = String(r.session_libelle ?? r.libelle ?? '').trim();
  const code = String(r.ue_code ?? '').trim();
  if (code && lib.endsWith(code)) {
    return lib.slice(0, lib.length - code.length).replace(/[\s—–-]+$/u, '').trim() || lib;
  }
  return lib;
}

export default function GradesPage() {
  const { data: session, status } = useSession();
  // L'année scolaire commande la sélection : elle restreint les noms de
  // classe, qui restreignent à leur tour les cours proposés.
  const [annee, setAnnee] = useState('');
  // « filiereId|nom »
  const [nomKey, setNomKey] = useState('');
  const [selectedCourse, setSelectedCourse] = useState('');
  const [selectedAssignment, setSelectedAssignment] = useState('');
  const [editingGrade, setEditingGrade] = useState<string | null>(null);
  const [grades, setGrades] = useState<{[key: string]: number | string}>({});

  // Cohortes où l'enseignant intervient, et leurs inscrits : l'API ne renvoie
  // que ses propres affectations.
  const { data: sessionsData, isLoading: assignmentsLoading } = useTeacherSessions();
  const { data: studentsData, isLoading: studentsLoading } = useTeacherStudents();
  const sessions: any[] = (sessionsData as any[]) ?? [];
  const allStudents: any[] = (studentsData as any[]) ?? [];

  // Années scolaires des cohortes de l'enseignant.
  const anneeOptions = useMemo(() => {
    const set = new Set<string>();
    for (const s of sessions) {
      const a = anneeScolaireOf(s.date_debut);
      if (a) set.add(a);
    }
    return Array.from(set)
      .sort((a, b) => b.localeCompare(a))
      .map((value) => ({ value, label: value }));
  }, [sessions]);

  // Noms de classe de l'année retenue.
  const nomOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of sessions) {
      const nom = nomDeClasseOf(s);
      if (!s.filiere_id || !nom) continue;
      if (annee && anneeScolaireOf(s.date_debut) !== annee) continue;
      map.set(`${s.filiere_id}|${nom}`, nom);
    }
    return Array.from(map, ([value, label]) => ({ value, label })).sort((a, b) =>
      a.label.localeCompare(b.label, 'fr')
    );
  }, [sessions, annee]);

  // Cours (cohortes d'UE) du nom de classe retenu.
  const courses = useMemo(() => {
    if (!nomKey) return [] as any[];
    return sessions
      .filter((s) => `${s.filiere_id}|${nomDeClasseOf(s)}` === nomKey)
      .filter((s) => (annee ? anneeScolaireOf(s.date_debut) === annee : true))
      .map((s) => ({
        id: s.id,
        name: `${s.ue_libelle ?? ''}${s.ue_code ? ` (${s.ue_code})` : ''}`.trim(),
        class: nomDeClasseOf(s),
      }));
  }, [sessions, nomKey, annee]);

  // Première année proposée par défaut.
  useEffect(() => {
    if (!annee && anneeOptions.length > 0) setAnnee(anneeOptions[0].value);
  }, [anneeOptions, annee]);

  // Changer d'année peut faire disparaître le nom retenu, et changer de nom
  // le cours retenu.
  useEffect(() => {
    if (nomKey && !nomOptions.some((o) => o.value === nomKey)) {
      setNomKey('');
      setSelectedCourse('');
    }
  }, [nomOptions, nomKey]);
  useEffect(() => {
    if (selectedCourse && !courses.some((c: any) => c.id === selectedCourse)) {
      setSelectedCourse('');
    }
  }, [courses, selectedCourse]);

  // Inscrits de la cohorte choisie.
  const students = useMemo(
    () => (selectedCourse ? allStudents.filter((st) => st.ue_session_id === selectedCourse) : []),
    [allStudents, selectedCourse]
  );

  const assignmentTypes = [
    { id: 'ctrl1', name: tx("screens.teacher.grades.page.controle1Fonctions"), totalPoints: 20, type: 'Contrôle' },
    { id: 'td1', name: tx("screens.teacher.grades.page.td1Exercices"), totalPoints: 10, type: 'TD' },
    { id: 'exam1', name: tx("screens.teacher.grades.page.examenPartiel"), totalPoints: 40, type: 'Examen' },
    { id: 'proj1', name: tx("screens.teacher.grades.page.projetDeGroupe"), totalPoints: 30, type: 'Projet' }
  ];

  // Une ligne par étudiant de la cohorte.
  const transformedStudents = useMemo(() => {
    return students.map((student: any) => ({
      id: String(student.student_id ?? student.id),
      firstName: student.first_name ?? '',
      lastName: student.last_name ?? '',
      matricule: student.matricule,
      email: student.email,
      currentGrade: null as number | null,
      hasSubmitted: false,
    }));
  }, [students]);

  const selectedCourseData = courses.find((c: any) => c.id === selectedCourse);
  const selectedAssignmentData = assignmentTypes.find(a => a.id === selectedAssignment);

  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-purple-500"></div>
      </div>
    );
  }

  if (!session) {
    redirect('/login');
  }

  // L'écran est réservé aux enseignants.
  const roles = (session as any)?.roles ?? [];
  const isTeacher = Array.isArray(roles) && roles.some((r: string) => ['teacher', 'Enseignant'].includes(r));

  if (!isTeacher) {
    redirect('/');
  }

  const handleGradeChange = (studentId: string, value: string) => {
    setGrades(prev => ({
      ...prev,
      [studentId]: value
    }));
  };

  const handleSaveGrade = (studentId: string) => {
    const grade = grades[studentId];
    if (grade !== undefined && grade !== '') {
      // Here you would save to your API
      console.log(`Saving grade ${grade} for student ${studentId}`);
      setEditingGrade(null);
    }
  };

  const handleSaveAllGrades = () => {
    console.log('Saving all grades:', grades);
    alert(tx("screens.teacher.grades.page.toutesLesNotesOntEteSauvegardees"));
  };

  const calculateStatistics = () => {
    const validGrades = transformedStudents
      .map(s => s.currentGrade || grades[s.id])
      .filter(g => g !== null && g !== undefined && g !== '')
      .map(g => Number(g));

    if (validGrades.length === 0) return { average: 0, min: 0, max: 0, count: 0 };

    return {
      average: validGrades.reduce((sum, grade) => sum + grade, 0) / validGrades.length,
      min: Math.min(...validGrades),
      max: Math.max(...validGrades),
      count: validGrades.length
    };
  };

  const stats = calculateStatistics();

  // Loading state
  if (assignmentsLoading || studentsLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-50 via-white to-pink-50">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin text-purple-600 mx-auto mb-4" />
          <p className="text-gray-600">{tx("screens.common.chargementDesDonnees")}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-pink-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b border-purple-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div>
              <h1 className="font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent whitespace-nowrap text-2xl leading-tight md:text-3xl">
                {tx("screens.teacher.grades.page.saisieDesNotes")}
              </h1>
              <p className="text-gray-600 whitespace-nowrap text-sm md:text-base">
                {tx("screens.teacher.grades.page.gerezEtSaisissezLesNotesDe")}
              </p>
            </div>
            <div className="flex items-center space-x-4">
              <button className="flex items-center space-x-2 px-4 py-2 border border-purple-600 text-purple-600 rounded-lg hover:bg-purple-50">
                <Upload className="w-4 h-4" />
                <span>{tx("screens.teacher.grades.page.importer")}</span>
              </button>
              <button className="flex items-center space-x-2 px-4 py-2 border border-gray-300 text-gray-600 rounded-lg hover:bg-gray-50">
                <Download className="w-4 h-4" />
                <span>{tx("screens.common.exporter")}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Course and Assignment Selection */}
        <div className="bg-white rounded-xl shadow-sm border border-purple-100 p-6 mb-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">{tx("screens.teacher.grades.page.selectionDeLaClasseEtDe")}</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {tx("screens.teacher.grades.page.anneeScolaire")}
              </label>
              <SearchableSelect
                value={annee}
                onChange={(v) => {
                  setAnnee(v);
                  setNomKey('');
                  setSelectedCourse('');
                }}
                placeholder={assignmentsLoading ? tx("screens.common.chargement") : tx("screens.common.anneeScolaire")}
                searchPlaceholder={tx("screens.common.rechercherUneAnnee")}
                options={anneeOptions}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {tx("screens.teacher.grades.page.nomDeClasse")}
              </label>
              <SearchableSelect
                value={nomKey}
                onChange={(v) => {
                  setNomKey(v);
                  setSelectedCourse('');
                }}
                disabled={!annee}
                placeholder={tx("screens.common.nomDeClasse")}
                searchPlaceholder={tx("screens.common.rechercherUnNomDeClasse")}
                options={nomOptions}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {tx("screens.common.cours3")}
              </label>
              <SearchableSelect
                value={selectedCourse}
                onChange={setSelectedCourse}
                disabled={!nomKey}
                placeholder={tx("screens.common.cours")}
                searchPlaceholder={tx("screens.teacher.grades.page.rechercherUnCours")}
                options={courses.map((course: any) => ({ value: course.id, label: course.name }))}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {tx("screens.teacher.grades.page.evaluation")}
              </label>
              <AntSelect
                value={selectedAssignment}
                onChange={(e) => setSelectedAssignment(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                disabled={!selectedCourse}
              >
                <option value="">{tx("screens.teacher.grades.page.selectionnerUneEvaluation")}</option>
                {assignmentTypes.map((assignment) => (
                  <option key={assignment.id} value={assignment.id}>
                    {assignment.name} ({assignment.totalPoints} {tx("screens.teacher.grades.page.pts")}
                  </option>
                ))}
              </AntSelect>
            </div>
          </div>
        </div>

        {selectedCourse && selectedAssignment && (
          <>
            {/* Statistics */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
              <div className="bg-white rounded-xl shadow-sm border border-purple-100 p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">{tx("screens.common.moyenne")}</p>
                    <p className="text-2xl font-bold text-purple-600">{stats.average.toFixed(1)}</p>
                  </div>
                  <div className="bg-purple-100 p-3 rounded-lg">
                    <Calculator className="w-6 h-6 text-purple-600" />
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-sm border border-purple-100 p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">{tx("screens.teacher.grades.page.noteMin")}</p>
                    <p className="text-2xl font-bold text-red-600">{stats.min}</p>
                  </div>
                  <div className="bg-red-100 p-3 rounded-lg">
                    <Award className="w-6 h-6 text-red-600" />
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-sm border border-purple-100 p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">{tx("screens.teacher.grades.page.noteMax")}</p>
                    <p className="text-2xl font-bold text-green-600">{stats.max}</p>
                  </div>
                  <div className="bg-green-100 p-3 rounded-lg">
                    <Award className="w-6 h-6 text-green-600" />
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-sm border border-purple-100 p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">{tx("screens.common.notes3")}</p>
                    <p className="text-2xl font-bold text-blue-600">{stats.count}/{students.length}</p>
                  </div>
                  <div className="bg-blue-100 p-3 rounded-lg">
                    <Users className="w-6 h-6 text-blue-600" />
                  </div>
                </div>
              </div>
            </div>

            {/* Grades Table */}
            <div className="bg-white rounded-xl shadow-sm border border-purple-100">
              <div className="p-6 border-b border-gray-200">
                <div className="flex justify-between items-center">
                  <div>
                    <h2 className="text-xl font-semibold text-gray-900">
                      {selectedAssignmentData?.name}
                    </h2>
                    <p className="text-gray-600 whitespace-nowrap text-sm md:text-base">
                      {txn("screens.teacher.grades.page.totalPoints", { selectedCourseDataName: selectedCourseData?.name, totalPoints: selectedAssignmentData?.totalPoints })}
                    </p>
                  </div>
                  <button
                    onClick={handleSaveAllGrades}
                    className="flex items-center space-x-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
                  >
                    <Save className="w-4 h-4" />
                    <span>{tx("screens.teacher.grades.page.sauvegarderTout")}</span>
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {tx("screens.common.etudiant")}
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {tx("screens.common.statut")}
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {txn("screens.teacher.grades.page.note", { totalPoints: selectedAssignmentData?.totalPoints })}
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {tx("screens.common.actions")}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {transformedStudents.map((student) => {
                      const currentGrade = grades[student.id] !== undefined ? grades[student.id] : student.currentGrade;
                      const isEditing = editingGrade === student.id;

                      return (
                        <tr key={student.id} className="hover:bg-gray-50">
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div>
                              <div className="text-sm font-medium text-gray-900">
                                {student.firstName} {student.lastName}
                              </div>
                              <div className="text-sm text-gray-500">{student.matricule}</div>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            {student.hasSubmitted ? (
                              <span className="px-2 py-1 text-xs font-medium rounded-full bg-green-100 text-green-800">
                                {tx("screens.teacher.grades.page.rendu")}
                              </span>
                            ) : (
                              <span className="px-2 py-1 text-xs font-medium rounded-full bg-red-100 text-red-800">
                                {tx("screens.common.nonRendu")}
                              </span>
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            {isEditing ? (
                              <div className="flex items-center space-x-2">
                                <input
                                  type="number"
                                  min="0"
                                  max={selectedAssignmentData?.totalPoints}
                                  step="0.5"
                                  value={grades[student.id] || ''}
                                  onChange={(e) => handleGradeChange(student.id, e.target.value)}
                                  className="w-20 px-2 py-1 border border-gray-300 rounded focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                                  autoFocus
                                />
                                <button
                                  onClick={() => handleSaveGrade(student.id)}
                                  className="p-1 text-green-600 hover:text-green-800"
                                >
                                  <Check className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => setEditingGrade(null)}
                                  className="p-1 text-red-600 hover:text-red-800"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center space-x-2">
                                <span className={`text-sm font-medium ${
                                  currentGrade !== null && currentGrade !== undefined && currentGrade !== ''
                                    ? 'text-gray-900'
                                    : 'text-gray-400'
                                }`}>
                                  {currentGrade !== null && currentGrade !== undefined && currentGrade !== ''
                                    ? `${currentGrade}/${selectedAssignmentData?.totalPoints}`
                                    : tx("screens.common.nonNote")
                                  }
                                </span>
                              </div>
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                            <div className="flex items-center space-x-2">
                              {!isEditing && (
                                <button
                                  onClick={() => setEditingGrade(student.id)}
                                  className="text-purple-600 hover:text-purple-900"
                                >
                                  <Edit className="w-4 h-4" />
                                </button>
                              )}
                              {student.hasSubmitted && (
                                <button className="text-blue-600 hover:text-blue-900">
                                  <Eye className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {(!selectedCourse || !selectedAssignment) && (
          <div className="bg-white rounded-xl shadow-sm border border-purple-100 p-12 text-center">
            <Award className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">{tx("screens.teacher.grades.page.selectionnezUnCoursEtUneEvaluation")}</h3>
            <p className="text-gray-600">
              {tx("screens.teacher.grades.page.choisissezDAbordUnCoursEt")}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
