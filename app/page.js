"use client";

import React from "react";
import ExploreBtn from "@/components/Explorebtn";
import MeetingCard from "@/components/MeetingCard";
import { meetings } from "@/lib/constants";

const Home = () => {
  return (
    <section>
      <h1 className="text-center">
        The Hub for Every  <br /> Conversation That Matters.
      </h1>
      <p className="text-center mt-5">
       Meet, Build, and Collaborate — Anytime, Anywhere.
      </p>

      <ExploreBtn />

      <div className="mt-20 space-y-7">
        <h3>Featured Meetings</h3>

        <ul className="events grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {meetings.map((meeting) => (
            <li key={meeting.roomId}>
              <MeetingCard {...meeting} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default Home;
