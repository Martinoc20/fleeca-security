import type {Metadata} from "next";
import {can,requirePageViewer} from "@/controllers/base/session";
import {NoAccess} from "@/views/components/fleeca/ui";
import {listCalendarEvents} from "@/models/calendar.model";
import {CalendarClient} from "@/views/calendar/calendar-client";
export const metadata:Metadata={title:"Calendario institucional"};
export default async function CalendarPage(){
 const viewer=await requirePageViewer();if(!can(viewer,"calendar.view"))return <NoAccess/>;
 const events=await listCalendarEvents(can(viewer,"calendar.manage"));
 return <CalendarClient initial={events as never} canManage={can(viewer,"calendar.manage")}/>;
}
