"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Checkbox } from "@/components/ui/checkbox"
import { ArrowLeft, Download, Trash2, Plus } from "lucide-react"
import { supabase } from "@/lib/supabase/client"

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

interface ProjectDetailViewProps {
  projectId: string
  projects: Project[]
  inventory: InventoryItem[]
  projectEquipment: ProjectEquipment[]
  onClose: () => void
  formatCurrency: (amount: number) => string
  getStatusColor: (status: string) => string
  calculateProjectValue: (projectId: string) => number
}

export default function ProjectDetailView({
  projectId,
  projects,
  inventory,
  projectEquipment,
  onClose,
  formatCurrency,
  getStatusColor,
  calculateProjectValue,
}: ProjectDetailViewProps) {
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set())
  const [selectedCategory, setSelectedCategory] = useState("Todas")
  const [bulkQuantity, setBulkQuantity] = useState("")
  const [bulkJornadas, setBulkJornadas] = useState("")

  const project = projects.find((p) => p.id === projectId)

  if (!project) {
    return (
      <div className="text-center py-8">
        <p className="text-muted-foreground">Proyecto no encontrado o eliminado.</p>
        <Button onClick={onClose} className="mt-4">
          Volver a Proyectos
        </Button>
      </div>
    )
  }

  const categories = ["Todas", ...new Set(inventory.map((item) => item.category))]

  const updateProjectStatus = async (newStatus: string) => {
    try {
      const { error } = await supabase.from("projects").update({ status: newStatus }).eq("id", projectId)
      if (error) throw error
    } catch (error) {
      console.error("Error updating project status:", error)
    }
  }

  const updateProjectDates = async (field: string, value: string) => {
    try {
      const { error } = await supabase
        .from("projects")
        .update({ [field]: value })
        .eq("id", projectId)
      if (error) throw error
    } catch (error) {
      console.error("Error updating project dates:", error)
    }
  }

  const updateEquipmentField = async (equipmentId: string, field: string, value: any) => {
    try {
      const { error } = await supabase
        .from("project_equipment")
        .update({ [field]: value })
        .eq("id", equipmentId)
      if (error) throw error
    } catch (error) {
      console.error("Error updating equipment:", error)
    }
  }

  const removeEquipment = async (equipmentId: string) => {
    try {
      const { error } = await supabase.from("project_equipment").delete().eq("id", equipmentId)
      if (error) throw error
    } catch (error) {
      console.error("Error removing equipment:", error)
    }
  }

  const addEquipmentToProject = async (inventoryIds: string[]) => {
    try {
      const jornadas = getProjectDurationInDays()
      const newItems = inventoryIds.map((id) => {
        const masterItem = inventory.find((inv) => inv.id === id)
        return {
          project_id: projectId,
          inventory_id: id,
          line_item_id: `line_${Date.now()}_${Math.random()}`,
          name: masterItem?.name || "",
          category: masterItem?.category || "",
          price_per_day: masterItem?.price_per_day || 0,
          quantity: 1,
          jornadas: jornadas,
          notes: "",
          subrented_provider: null,
          subrented_quantity: 0,
        }
      })

      const { error } = await supabase.from("project_equipment").insert(newItems)
      if (error) throw error
    } catch (error) {
      console.error("Error adding equipment:", error)
    }
  }

  const deleteProject = async () => {
    if (confirm("¿Estás seguro de que quieres eliminar este proyecto?")) {
      try {
        const { error } = await supabase.from("projects").delete().eq("id", projectId)
        if (error) throw error
        onClose()
      } catch (error) {
        console.error("Error deleting project:", error)
      }
    }
  }

  const exportToCSV = () => {
    let csvContent = "data:text/csv;charset=utf-8,"
    csvContent += "TIPO,VALOR\r\n"
    csvContent += `PROYECTO,"${project.name}"\r\nCLIENTE,"${project.client}"\r\n`
    csvContent += `INICIO_PRODUCCION,${project.start_date}\r\nFIN_PRODUCCION,${project.end_date}\r\n`
    csvContent += `RETIRO,${project.pickup_datetime}\r\nDEVOLUCION,${project.return_datetime}\r\n\r\n`
    csvContent += "EQUIPO,CATEGORIA,CANTIDAD,JORNADAS,PRECIO_POR_DIA,SUBTOTAL,SUBALQUILADO,PROVEEDOR,NOTAS\r\n"

    projectEquipment.forEach((eq) => {
      const subtotal = eq.price_per_day * eq.quantity * eq.jornadas
      const subrentedQty = eq.subrented_quantity || 0
      const provider = eq.subrented_provider || ""
      const notes = eq.notes || ""
      csvContent += `"${eq.name}","${eq.category}",${eq.quantity},${eq.jornadas},${eq.price_per_day},${subtotal},${subrentedQty},"${provider}","${notes}"\r\n`
    })

    const link = document.createElement("a")
    link.setAttribute("href", encodeURI(csvContent))
    link.setAttribute("download", `reporte_${project.name.replace(/\s+/g, "_")}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const getProjectDurationInDays = () => {
    if (!project.start_date || !project.end_date) return 1
    const startDate = new Date(project.start_date)
    const endDate = new Date(project.end_date)
    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime()) || startDate > endDate) return 1
    return Math.max(1, Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1)
  }

  const filteredInventory =
    selectedCategory === "Todas" ? inventory : inventory.filter((item) => item.category === selectedCategory)

  const applyBulkChanges = async () => {
    if (selectedItems.size === 0) return

    const updates = Array.from(selectedItems).map((equipmentId) => {
      const updateData: any = {}
      if (bulkQuantity) updateData.quantity = Number.parseInt(bulkQuantity, 10)
      if (bulkJornadas) updateData.jornadas = Number.parseInt(bulkJornadas, 10)

      return supabase.from("project_equipment").update(updateData).eq("id", equipmentId)
    })

    try {
      await Promise.all(updates)
      setSelectedItems(new Set())
      setBulkQuantity("")
      setBulkJornadas("")
    } catch (error) {
      console.error("Error applying bulk changes:", error)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <Button variant="ghost" onClick={onClose} className="mb-4">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Volver a Proyectos
        </Button>
        <div className="flex gap-2">
          <Button onClick={exportToCSV} variant="outline" className="bg-green-600 hover:bg-green-700 text-white">
            <Download className="h-4 w-4 mr-2" />
            Exportar CSV
          </Button>
          <Button onClick={deleteProject} variant="destructive">
            <Trash2 className="h-4 w-4 mr-2" />
            Eliminar Proyecto
          </Button>
        </div>
      </div>

      {/* Project Info */}
      <Card>
        <CardHeader>
          <div className="flex flex-col md:flex-row justify-between items-start gap-4">
            <div className="flex-1">
              <CardTitle className="text-3xl font-bold font-serif">{project.name}</CardTitle>
              <p className="text-xl text-muted-foreground mt-2">{project.client}</p>
            </div>
            <div className="text-right">
              <Select value={project.status} onValueChange={updateProjectStatus}>
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Pendiente">Pendiente</SelectItem>
                  <SelectItem value="Confirmado">Confirmado</SelectItem>
                  <SelectItem value="En Proceso">En Proceso</SelectItem>
                  <SelectItem value="Finalizado">Finalizado</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-3xl font-bold mt-2">{formatCurrency(calculateProjectValue(projectId))}</p>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Fechas de Producción</label>
              <div className="flex gap-2">
                <Input
                  type="date"
                  value={project.start_date || ""}
                  onChange={(e) => updateProjectDates("start_date", e.target.value)}
                />
                <Input
                  type="date"
                  value={project.end_date || ""}
                  onChange={(e) => updateProjectDates("end_date", e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Fechas de Logística</label>
              <div className="flex gap-2">
                <Input
                  type="datetime-local"
                  value={project.pickup_datetime || ""}
                  onChange={(e) => updateProjectDates("pickup_datetime", e.target.value)}
                />
                <Input
                  type="datetime-local"
                  value={project.return_datetime || ""}
                  onChange={(e) => updateProjectDates("return_datetime", e.target.value)}
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Equipment Table */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Equipamiento del Proyecto</CardTitle>
              {selectedItems.size > 0 && (
                <div className="flex items-center gap-2 p-2 bg-muted rounded-md">
                  <span className="text-sm font-medium">{selectedItems.size} item(s) seleccionado(s)</span>
                  <Input
                    type="number"
                    placeholder="Cantidad"
                    value={bulkQuantity}
                    onChange={(e) => setBulkQuantity(e.target.value)}
                    className="w-20"
                  />
                  <Input
                    type="number"
                    placeholder="Jornadas"
                    value={bulkJornadas}
                    onChange={(e) => setBulkJornadas(e.target.value)}
                    className="w-20"
                  />
                  <Button onClick={applyBulkChanges} size="sm">
                    Aplicar
                  </Button>
                </div>
              )}
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">
                      <Checkbox
                        checked={selectedItems.size === projectEquipment.length && projectEquipment.length > 0}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            setSelectedItems(new Set(projectEquipment.map((eq) => eq.id)))
                          } else {
                            setSelectedItems(new Set())
                          }
                        }}
                      />
                    </TableHead>
                    <TableHead>Item</TableHead>
                    <TableHead>Categoría</TableHead>
                    <TableHead>Cant.</TableHead>
                    <TableHead>Jornadas</TableHead>
                    <TableHead>Precio/Día</TableHead>
                    <TableHead>Subtotal</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {projectEquipment.map((equipment) => (
                    <TableRow key={equipment.id}>
                      <TableCell>
                        <Checkbox
                          checked={selectedItems.has(equipment.id)}
                          onCheckedChange={(checked) => {
                            const newSelected = new Set(selectedItems)
                            if (checked) {
                              newSelected.add(equipment.id)
                            } else {
                              newSelected.delete(equipment.id)
                            }
                            setSelectedItems(newSelected)
                          }}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          value={equipment.name}
                          onChange={(e) => updateEquipmentField(equipment.id, "name", e.target.value)}
                          className="min-w-32"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          value={equipment.category}
                          onChange={(e) => updateEquipmentField(equipment.id, "category", e.target.value)}
                          className="min-w-24"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          value={equipment.quantity}
                          onChange={(e) =>
                            updateEquipmentField(equipment.id, "quantity", Number.parseInt(e.target.value, 10))
                          }
                          className="w-16"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          value={equipment.jornadas}
                          onChange={(e) =>
                            updateEquipmentField(equipment.id, "jornadas", Number.parseInt(e.target.value, 10))
                          }
                          className="w-20"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          step="0.01"
                          value={equipment.price_per_day}
                          onChange={(e) =>
                            updateEquipmentField(equipment.id, "price_per_day", Number.parseFloat(e.target.value))
                          }
                          className="w-24"
                        />
                      </TableCell>
                      <TableCell className="font-medium">
                        {formatCurrency(equipment.price_per_day * equipment.quantity * equipment.jornadas)}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => removeEquipment(equipment.id)}
                          className="text-destructive hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>

        {/* Add Equipment */}
        <div>
          <Card>
            <CardHeader>
              <CardTitle>Añadir Equipos</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium">Filtrar por Categoría</label>
                <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((category) => (
                      <SelectItem key={category} value={category}>
                        {category}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm font-medium">Equipo Disponible</label>
                <div className="max-h-40 overflow-y-auto border rounded-md p-2 space-y-2">
                  {filteredInventory.map((item) => (
                    <div key={item.id} className="flex items-center justify-between p-2 hover:bg-muted rounded-sm">
                      <div className="flex-1">
                        <p className="text-sm font-medium">{item.name}</p>
                        <p className="text-xs text-muted-foreground">Disp: {item.total_quantity}</p>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => addEquipmentToProject([item.id])}
                        className="bg-indigo-600 hover:bg-indigo-700"
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
