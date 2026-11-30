import { ArrowDownRight } from 'lucide-react'
import { getDepartmentIcon } from '../lib/departmentIcons.js'

export default function DepartmentCard({ department, count, onOpen }) {
  const Icon = getDepartmentIcon(department)
  return <button className="department-card" onClick={() => onOpen(department)}>
    <span className={`department-icon ${department.color}`}><Icon size={20} /></span>
    <span className="department-copy"><b>{department.name}</b><small>{count} apps</small></span>
    <ArrowDownRight size={17} className="department-arrow" />
  </button>
}
