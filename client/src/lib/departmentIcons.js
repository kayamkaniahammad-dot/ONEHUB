import {
  BriefcaseBusiness, Clapperboard, GraduationCap, HeartPulse, MessageCircle,
  Plane, ShoppingBag, ShoppingBasket, Sparkles, Utensils, Users,
} from 'lucide-react'

export const departmentIcons = {
  MessageCircle, Users, ShoppingBag, Utensils, ShoppingBasket,
  Plane, Clapperboard, GraduationCap, BriefcaseBusiness, HeartPulse, Sparkles,
}

export const getDepartmentIcon = department => departmentIcons[department.iconName] || department.icon || MessageCircle
