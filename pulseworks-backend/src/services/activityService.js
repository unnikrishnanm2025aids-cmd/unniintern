import Activity from '../models/Activity.js'

export function publicActivity(activity) {
  const record = activity.toObject ? activity.toObject() : activity
  return {
    id: String(record._id ?? record.id),
    actorId: String(record.actorId),
    actorName: record.actorName,
    taskId: record.taskId,
    taskTitle: record.taskTitle,
    action: record.action,
    createdAt: record.createdAt,
  }
}

export async function recordTaskActivity(req, task, action) {
  const ownerId = String(task.createdBy?._id ?? task.createdBy ?? req.user.id)
  const activity = await Activity.create({
    ownerId,
    actorId: req.user.id,
    actorName: req.user.name,
    taskId: String(task._id ?? task.id),
    taskTitle: task.title,
    action,
  })
  const data = publicActivity(activity)
  const io = req.app.get('io')
  if (io) {
    io.to(`user:${ownerId}`).to('admins').emit('activity:new', data)
  }
  return data
}
