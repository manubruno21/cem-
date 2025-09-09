"use client"

import type React from "react"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { supabase } from "@/lib/supabase/client"

interface AddProjectModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export default function AddProjectModal({ open, onOpenChange }: AddProjectModalProps) {
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setLoading(true)

    const formData = new FormData(e.currentTarget)
    const projectData = {
      name: formData.get("name") as string,
      client: formData.get("client") as string,
      start_date: formData.get("start_date") as string,
      end_date: formData.get("end_date") as string,
      pickup_datetime: formData.get("pickup_datetime") as string,
      return_datetime: formData.get("return_datetime") as string,
      status: "Pendiente",
    }

    try {
      const { error } = await supabase.from("projects").insert([projectData])
      if (error) throw error
      onOpenChange(false)
      ;(e.target as HTMLFormElement).reset()
    } catch (error) {
      console.error("Error creating project:", error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nuevo Proyecto</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Nombre del Proyecto</Label>
            <Input id="name" name="name" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="client">Cliente</Label>
            <Input id="client" name="client" required />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="start_date">Inicio Producción</Label>
              <Input id="start_date" name="start_date" type="date" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="end_date">Fin Producción</Label>
              <Input id="end_date" name="end_date" type="date" required />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="pickup_datetime">Retiro</Label>
              <Input id="pickup_datetime" name="pickup_datetime" type="datetime-local" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="return_datetime">Devolución</Label>
              <Input id="return_datetime" name="return_datetime" type="datetime-local" required />
            </div>
          </div>
          <div className="flex justify-end space-x-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading} className="bg-indigo-600 hover:bg-indigo-700">
              {loading ? "Creando..." : "Crear Proyecto"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
