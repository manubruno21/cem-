"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Plus, Search, Calendar } from "lucide-react"
import AddProjectModal from "./add-project-modal"

interface Project {
  id: string
  name: string
  client: string
  start_date: string
  end_date: string
  pickup_datetime: string
  return_datetime: string
  status: "Pendiente" | "Confirmado" | "En Proceso" | "Finalizado"
  created_at: string
}

interface ProjectEquipment {
  id: string
  project_id: string
  inventory_id: string
  line_item_id: string
  name: string
  category: string
  quantity: number
  jornadas: number
  price_per_day: number
  notes: string
  subrented_provider: string
  subrented_quantity: number
}

interface ProjectsViewProps {
  projects: Project[]
  projectEquipment: ProjectEquipment[]
  onProjectClick: (projectId: string) => void
  formatCurrency: (amount: number) => string
  getStatusColor: (status: string) => string
  calculateProjectValue: (projectId: string) => number
}

export default function ProjectsView({
  projects,
  projectEquipment,
  onProjectClick,
  formatCurrency,
  getStatusColor,
  calculateProjectValue,
}: ProjectsViewProps) {
  const [searchTerm, setSearchTerm] = useState("")
  const [sortOrder, setSortOrder] = useState("date_desc")
  const [dateFilterStart, setDateFilterStart] = useState("")
  const [dateFilterEnd, setDateFilterEnd] = useState("")
  const [showAddModal, setShowAddModal] = useState(false)

  // Filter and sort projects
  let filteredProjects = projects.filter(
    (p) =>
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.client.toLowerCase().includes(searchTerm.toLowerCase()),
  )

  if (dateFilterStart && dateFilterEnd) {
    const filterStart = new Date(dateFilterStart)
    const filterEnd = new Date(dateFilterEnd)
    filteredProjects = filteredProjects.filter((p) => {
      if (!p.start_date || !p.end_date) return false
      const projectStart = new Date(p.start_date)
      const projectEnd = new Date(p.end_date)
      return projectStart <= filterEnd && projectEnd >= filterStart
    })
  }

  filteredProjects.sort((a, b) => {
    switch (sortOrder) {
      case "date_asc":
        return new Date(a.start_date).getTime() - new Date(b.start_date).getTime()
      case "name_asc":
        return a.name.localeCompare(b.name)
      case "client_asc":
        return a.client.localeCompare(b.client)
      default:
        return new Date(b.start_date).getTime() - new Date(a.start_date).getTime()
    }
  })

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case "Confirmado":
        return "default"
      case "En Proceso":
        return "secondary"
      case "Pendiente":
        return "outline"
      case "Finalizado":
        return "secondary"
      default:
        return "outline"
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold font-serif">Proyectos</h1>
          <p className="text-muted-foreground">Gestiona todos tus proyectos de alquiler</p>
        </div>
        <Button onClick={() => setShowAddModal(true)} className="bg-indigo-600 hover:bg-indigo-700">
          <Plus className="h-4 w-4 mr-2" />
          Nuevo Proyecto
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por nombre o cliente..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <div className="relative">
              <Calendar className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                type="date"
                value={dateFilterStart}
                onChange={(e) => setDateFilterStart(e.target.value)}
                className="pl-10"
              />
            </div>
            <div className="relative">
              <Calendar className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                type="date"
                value={dateFilterEnd}
                onChange={(e) => setDateFilterEnd(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={sortOrder} onValueChange={setSortOrder}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="date_desc">Más Recientes</SelectItem>
                <SelectItem value="date_asc">Más Antiguos</SelectItem>
                <SelectItem value="name_asc">Nombre (A-Z)</SelectItem>
                <SelectItem value="client_asc">Cliente (A-Z)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Projects Table */}
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Estado</TableHead>
              <TableHead>Proyecto</TableHead>
              <TableHead>Cliente</TableHead>
              <TableHead>Fechas de Producción</TableHead>
              <TableHead>Valor</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredProjects.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                  No se encontraron proyectos con los filtros actuales.
                </TableCell>
              </TableRow>
            ) : (
              filteredProjects.map((project) => (
                <TableRow
                  key={project.id}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => onProjectClick(project.id)}
                >
                  <TableCell>
                    <div className="flex items-center space-x-2">
                      <div className={`status-dot ${getStatusColor(project.status)}`} />
                      <Badge variant={getStatusBadgeVariant(project.status)}>{project.status}</Badge>
                    </div>
                  </TableCell>
                  <TableCell className="font-medium">{project.name}</TableCell>
                  <TableCell>{project.client}</TableCell>
                  <TableCell>
                    {project.start_date && project.end_date
                      ? `${project.start_date} al ${project.end_date}`
                      : "Sin fechas"}
                  </TableCell>
                  <TableCell className="font-medium">{formatCurrency(calculateProjectValue(project.id))}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      {/* Add Project Modal */}
      <AddProjectModal open={showAddModal} onOpenChange={setShowAddModal} />
    </div>
  )
}
