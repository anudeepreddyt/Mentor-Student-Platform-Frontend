"use client";
import { useParams } from "next/navigation";
import dynamic from "next/dynamic";
import { Gate } from "../../../components/Common";
const Workspace = dynamic(() => import("../../../components/Workspace"), {
  ssr: false,
});
export default function Page() {
  const { id } = useParams<{ id: string }>();
  return <Gate>{(user) => <Workspace id={id} user={user} />}</Gate>;
}
