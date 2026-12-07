'use client';

import React, { createContext, useContext, useState, ReactNode } from 'react';

export interface SurveyTask {
  id: string;
  title: string;
  status: string;
}

interface AssignedSurveyTask extends SurveyTask {
  clientName: string;
  surveyType: string;
  location: string;
  contactPerson: string;
  contactPhone: string;
  assignedEngineer: string;
  assignedDepartment: string;
}

interface TaskContextType {
  tasks: AssignedSurveyTask[];
  addTask: (task: AssignedSurveyTask) => void;
}

const TaskContext = createContext<TaskContextType | undefined>(undefined);

export function TaskProvider({ children }: { children: ReactNode }) {
  const [tasks, setTasks] = useState<AssignedSurveyTask[]>([]);
  const addTask = (task: AssignedSurveyTask) => setTasks((prev) => [...prev, task]);

  return (
    <TaskContext.Provider value={{ tasks, addTask }}>
      {children}
    </TaskContext.Provider>
  );
}

export function useTasks() {
  const context = useContext(TaskContext);
  if (!context) {
    throw new Error('useTasks must be used within a TaskProvider');
  }
  return context;
}
