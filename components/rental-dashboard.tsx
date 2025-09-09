"use client"

import { useState, useEffect } from "react"
import { supabase } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Video, LogOut, Package, FolderOpen } from "lucide-react"
import { signOut } from "@/lib/actions"
import ProjectsView from "./projects-view"
import InventoryView from "./inventory-view"
import ProjectDetailView from "./project-detail-view"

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

interface InventoryItem {
  id: string
  name: string
  category: string
  price_per_day: number
  type: "bulto" | "serie"
  total_quantity: number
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

export default function RentalDashboard() {
  const [projects, setProjects] = useState<Project[]>([])
  const [inventory, setInventory] = useState<InventoryItem[]>([])
  const [projectEquipment, setProjectEquipment] = useState<ProjectEquipment[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState("projects")
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null)

  useEffect(() => {
    fetchData()
    setupRealtimeSubscriptions()
  }, [])

  const fetchData = async () => {
    try {
      const [projectsRes, inventoryRes, equipmentRes] = await Promise.all([
        supabase.from("projects").select("*").order("created_at", { ascending: false }),
        supabase.from("inventory").select("*").order("name"),
        supabase.from("project_equipment").select("*"),
      ])

      if (projectsRes.data) setProjects(projectsRes.data)
      if (inventoryRes.data) setInventory(inventoryRes.data)
      if (equipmentRes.data) setProjectEquipment(equipmentRes.data)
    } catch (error) {
      console.error("Error fetching data:", error)
    } finally {
      setLoading(false)
    }
  }

  const setupRealtimeSubscriptions = () => {
    const projectsSubscription = supabase
      .channel("projects")
      .on("postgres_changes", { event: "*", schema: "public", table: "projects" }, fetchData)
      .subscribe()

    const inventorySubscription = supabase
      .channel("inventory")
      .on("postgres_changes", { event: "*", schema: "public", table: "inventory" }, fetchData)
      .subscribe()

    const equipmentSubscription = supabase
      .channel("project_equipment")
      .on("postgres_changes", { event: "*", schema: "public", table: "project_equipment" }, fetchData)
      .subscribe()

    return () => {
      projectsSubscription.unsubscribe()
      inventorySubscription.unsubscribe()
      equipmentSubscription.unsubscribe()
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Confirmado":
        return "bg-green-500"
      case "En Proceso":
        return "bg-yellow-500"
      case "Pendiente":
        return "bg-blue-500"
      case "Finalizado":
        return "bg-gray-500"
      default:
        return "bg-gray-400"
    }
  }

  const calculateProjectValue = (projectId: string) => {
    const equipment = projectEquipment.filter((eq) => eq.project_id === projectId)
    return equipment.reduce((total, item) => {
      return total + item.price_per_day * item.quantity * item.jornadas
    }, 0)
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("es-AR", {
      style: "currency",
      currency: "ARS",
    }).format(amount)
  }

  const openProjectDetail = (projectId: string) => {
    setSelectedProjectId(projectId)
    setActiveTab("project-detail")
  }

  const closeProjectDetail = () => {
    setSelectedProjectId(null)
    setActiveTab("projects")
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
          <span className="text-lg font-medium">Cargando...</span>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card">
        <div className="flex h-16 items-center justify-between px-6">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <Video className="h-8 w-8 text-primary" />
              <span className="text-2xl font-bold font-serif">RentalSys</span>
            </div>
            <Badge variant="secondary" className="hidden sm:inline-flex">
              Sistema de Gestión de Alquileres
            </Badge>
          </div>

          <form action={signOut}>
            <Button variant="outline" size="sm">
              <LogOut className="h-4 w-4 mr-2" />
              Cerrar Sesión
            </Button>
          </form>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-6 py-8">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-2 lg:w-auto lg:grid-cols-3">
            <TabsTrigger value="projects" className="flex items-center space-x-2">
              <FolderOpen className="h-4 w-4" />
              <span>Proyectos</span>
            </TabsTrigger>
            <TabsTrigger value="inventory" className="flex items-center space-x-2">
              <Package className="h-4 w-4" />
              <span>Inventario</span>
            </TabsTrigger>
            {selectedProjectId && (
              <TabsTrigger value="project-detail" className="flex items-center space-x-2">
                <FolderOpen className="h-4 w-4" />
                <span>Detalle</span>
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="projects">
            <ProjectsView
              projects={projects}
              projectEquipment={projectEquipment}
              onProjectClick={openProjectDetail}
              formatCurrency={formatCurrency}
              getStatusColor={getStatusColor}
              calculateProjectValue={calculateProjectValue}
            />
          </TabsContent>

          <TabsContent value="inventory">
            <InventoryView inventory={inventory} formatCurrency={formatCurrency} />
          </TabsContent>

          {selectedProjectId && (
            <TabsContent value="project-detail">
              <ProjectDetailView
                projectId={selectedProjectId}
                projects={projects}
                inventory={inventory}
                projectEquipment={projectEquipment.filter((eq) => eq.project_id === selectedProjectId)}
                onClose={closeProjectDetail}
                formatCurrency={formatCurrency}
                getStatusColor={getStatusColor}
                calculateProjectValue={calculateProjectValue}
              />
            </TabsContent>
          )}
        </Tabs>
      </main>
    </div>
  )
}
