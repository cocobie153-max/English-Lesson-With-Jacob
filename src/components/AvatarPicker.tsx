import { AvatarFace, type AvatarGender, type AvatarRole } from "./AvatarFace";

interface AvatarPickerProps {
  role: AvatarRole;
  gender: AvatarGender;
  onChangeRole?: (r: AvatarRole) => void;
  onChangeGender: (g: AvatarGender) => void;
  allowRoleSwitch?: boolean;
}

export function AvatarPicker({
  role,
  gender,
  onChangeRole,
  onChangeGender,
  allowRoleSwitch = false,
}: AvatarPickerProps) {
  return (
    <div className="space-y-3">
      {allowRoleSwitch && onChangeRole && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-[#4E5D57] mr-1">Avatar:</span>
          <div className="flex items-center gap-1 p-1 bg-white rounded-xl border border-[#DFE4DE]">
            <button
              type="button"
              onClick={() => onChangeRole("friend")}
              className={`px-3.5 min-h-[38px] rounded-lg text-sm font-medium transition cursor-pointer ${
                role === "friend" ? "bg-[#1B5E4B] text-white" : "text-[#35443E]"
              }`}
            >
              Friend
            </button>
            <button
              type="button"
              onClick={() => onChangeRole("interviewer")}
              className={`px-3.5 min-h-[38px] rounded-lg text-sm font-medium transition cursor-pointer ${
                role === "interviewer" ? "bg-[#14211D] text-white" : "text-[#35443E]"
              }`}
            >
              Interviewer
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 max-w-sm">
        {(["female", "male"] as AvatarGender[]).map((g) => {
          const active = gender === g;
          return (
            <button
              key={g}
              type="button"
              onClick={() => onChangeGender(g)}
              className={`rounded-2xl border-2 p-2.5 text-left transition cursor-pointer bg-white ${
                active ? "border-[#1B5E4B]" : "border-[#DFE4DE] hover:border-[#9BB5AC]"
              }`}
            >
              <div className="aspect-[16/15] w-full rounded-xl overflow-hidden mb-2">
                <AvatarFace
                  role={role}
                  gender={g}
                  expression={role === "friend" ? "smile" : "neutral"}
                  mouthOpen={0}
                  isSpeaking={false}
                  isUserSpeaking={false}
                  compact
                />
              </div>
              <p className="text-sm font-semibold text-[#14211D] px-0.5">
                {g === "female" ? "Female" : "Male"}{" "}
                <span className="text-xs font-normal text-[#6C7B75]">
                  · {role === "friend" ? "Friend" : "Interviewer"}
                </span>
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
